from __future__ import annotations

from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from temporalio.exceptions import WorkflowAlreadyStartedError

from app.config import get_settings
from app.contracts import ACTIVE_RUN_STATUSES, ACTION_NAMES, ManualInstruction, OrderEvent, SupervisorSnapshot, WorkflowCommand, WorkflowStartInput, utcnow_iso
from app.models import ActivityLogModel, OrderRunModel, SupervisorModel
from app.schemas import (
    ActivityLogResponse,
    EventCreateRequest,
    RunCreateRequest,
    RunDetailResponse,
    RunResponse,
    SupervisorCreateRequest,
)
from app.temporal.client import get_temporal_client
from app.temporal.workflow import OrderSupervisorWorkflow


def serialize_run(run: OrderRunModel) -> RunResponse:
    return RunResponse(
        id=run.id,
        order_id=run.order_id,
        supervisor_id=run.supervisor_id,
        temporal_workflow_id=run.temporal_workflow_id,
        temporal_run_id=run.temporal_run_id,
        status=run.status,
        order_state=run.order_state,
        order_context=run.order_context_json,
        memory_summary=run.memory_summary,
        last_decision_summary=run.last_decision_summary,
        next_wake_at=run.next_wake_at,
        paused_at=run.paused_at,
        extra_instructions=run.extra_instructions_json,
        final_summary=run.final_summary,
        final_learnings=run.final_learnings,
        final_recommendations=run.final_recommendations,
        completed_at=run.completed_at,
        created_at=run.created_at,
        updated_at=run.updated_at,
    )


def serialize_activity(entry: ActivityLogModel) -> ActivityLogResponse:
    return ActivityLogResponse(
        id=entry.id,
        run_id=entry.run_id,
        entry_type=entry.entry_type,
        subtype=entry.subtype,
        summary=entry.summary,
        payload=entry.payload_json,
        created_at=entry.created_at,
    )


async def list_supervisors(session: AsyncSession) -> list[SupervisorModel]:
    result = await session.scalars(select(SupervisorModel).order_by(SupervisorModel.created_at.desc()))
    return list(result)


async def get_supervisor(session: AsyncSession, supervisor_id: str) -> SupervisorModel:
    supervisor = await session.get(SupervisorModel, supervisor_id)
    if supervisor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supervisor not found")
    return supervisor


async def create_supervisor(session: AsyncSession, payload: SupervisorCreateRequest) -> SupervisorModel:
    unsupported = sorted(set(payload.available_actions) - set(ACTION_NAMES))
    if unsupported:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported actions requested: {', '.join(unsupported)}",
        )
    supervisor = SupervisorModel(
        id=str(uuid4()),
        name=payload.name,
        base_instruction=payload.base_instruction,
        available_actions=payload.available_actions,
        default_wake_minutes=payload.default_wake_minutes,
        model_name=payload.model_name,
        wake_aggressiveness=payload.wake_aggressiveness,
    )
    session.add(supervisor)
    await session.commit()
    await session.refresh(supervisor)
    return supervisor


async def create_run(session: AsyncSession, payload: RunCreateRequest) -> RunResponse:
    settings = get_settings()
    supervisor = await get_supervisor(session, payload.supervisor_id)
    existing_run = await session.scalar(
        select(OrderRunModel)
        .where(OrderRunModel.order_id == payload.order_id)
        .order_by(OrderRunModel.created_at.desc())
    )
    if existing_run:
        if existing_run.status in ACTIVE_RUN_STATUSES:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An active run already exists for this order")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"A run already exists for this order with status '{existing_run.status}'. "
                "Reuse that run or start a new run with a different order ID."
            ),
        )

    run_id = str(uuid4())
    workflow_id = f"order:{payload.order_id}"
    run = OrderRunModel(
        id=run_id,
        order_id=payload.order_id,
        supervisor_id=payload.supervisor_id,
        temporal_workflow_id=workflow_id,
        temporal_run_id=None,
        status="starting",
        order_state="created",
        order_context_json=payload.order_context,
        memory_summary="Order created. Initial review pending.",
        last_decision_summary="Run record created.",
        extra_instructions_json=payload.initial_instructions,
    )
    session.add(run)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A run already exists for this order or workflow ID. Start the run with a different order ID.",
        ) from exc

    start_input = WorkflowStartInput(
        run_id=run_id,
        order_id=payload.order_id,
        workflow_id=workflow_id,
        workflow_run_id=None,
        supervisor=SupervisorSnapshot(
            supervisor_id=supervisor.id,
            name=supervisor.name,
            base_instruction=supervisor.base_instruction,
            available_actions=supervisor.available_actions,
            default_wake_minutes=supervisor.default_wake_minutes,
            model_name=supervisor.model_name,
            wake_aggressiveness=supervisor.wake_aggressiveness,
        ),
        order_context=payload.order_context,
        initial_instructions=payload.initial_instructions,
        initial_event=OrderEvent(
            event_type="order_created",
            summary="Order created and workflow started.",
            payload=payload.order_context,
            created_at=utcnow_iso(),
        ),
        max_workflow_age_hours=settings.max_workflow_age_hours,
    )

    try:
        client = await get_temporal_client()
        handle = await client.start_workflow(
            OrderSupervisorWorkflow.run,
            start_input,
            id=workflow_id,
            task_queue=settings.temporal_task_queue,
        )
    except WorkflowAlreadyStartedError as exc:
        await session.execute(delete(OrderRunModel).where(OrderRunModel.id == run_id))
        await session.commit()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Workflow already exists for this order") from exc
    except Exception as exc:  # noqa: BLE001
        await session.execute(delete(OrderRunModel).where(OrderRunModel.id == run_id))
        await session.commit()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Failed to start workflow: {exc}") from exc

    run.temporal_run_id = _extract_run_id(handle)
    await session.commit()
    await session.refresh(run)
    return serialize_run(run)


async def list_runs(session: AsyncSession) -> list[RunResponse]:
    result = await session.scalars(select(OrderRunModel).order_by(OrderRunModel.updated_at.desc(), OrderRunModel.created_at.desc()))
    runs = list(result)
    import asyncio
    await asyncio.gather(*[_sync_run_status(session, run) for run in runs if run.status in ACTIVE_RUN_STATUSES])
    return [serialize_run(run) for run in runs]


async def get_run_detail(session: AsyncSession, run_id: str) -> RunDetailResponse:
    run = await session.get(OrderRunModel, run_id)
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Run not found")
    await _sync_run_status(session, run)
    activities = await session.scalars(
        select(ActivityLogModel).where(ActivityLogModel.run_id == run_id).order_by(ActivityLogModel.created_at.asc(), ActivityLogModel.id.asc())
    )
    return RunDetailResponse(run=serialize_run(run), activities=[serialize_activity(entry) for entry in activities])


async def send_event(session: AsyncSession, run_id: str, payload: EventCreateRequest) -> None:
    run = await _get_run_or_404(session, run_id)
    handle = await _get_workflow_handle(run.temporal_workflow_id)
    await handle.signal(
        "ingest_event",
        OrderEvent(
            event_type=payload.event_type,
            summary=payload.summary,
            payload=payload.payload,
            created_at=utcnow_iso(),
        ),
    )


async def add_instruction(session: AsyncSession, run_id: str, instruction: str) -> None:
    run = await _get_run_or_404(session, run_id)
    handle = await _get_workflow_handle(run.temporal_workflow_id)
    await handle.signal("add_instruction", ManualInstruction(instruction=instruction, created_at=utcnow_iso()))


async def send_command(session: AsyncSession, run_id: str, signal_name: str, reason: str | None) -> None:
    run = await _get_run_or_404(session, run_id)
    handle = await _get_workflow_handle(run.temporal_workflow_id)
    await handle.signal(signal_name, WorkflowCommand(reason=reason, created_at=utcnow_iso()))


async def _get_run_or_404(session: AsyncSession, run_id: str) -> OrderRunModel:
    run = await session.get(OrderRunModel, run_id)
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Run not found")
    return run


async def _get_workflow_handle(workflow_id: str):
    client = await get_temporal_client()
    return client.get_workflow_handle(workflow_id)


def _extract_run_id(handle) -> str | None:
    for attribute in ("result_run_id", "first_execution_run_id", "run_id"):
        value = getattr(handle, attribute, None)
        if value:
            return value
    return None


async def get_analytics_summary(session: AsyncSession) -> AnalyticsResponse:
    from sqlalchemy import func
    from app.schemas import AnalyticsResponse
    
    total_runs = await session.scalar(select(func.count(OrderRunModel.id))) or 0
    active_runs = await session.scalar(
        select(func.count(OrderRunModel.id)).where(OrderRunModel.status.in_(list(ACTIVE_RUN_STATUSES)))
    ) or 0
    completed_runs = total_runs - active_runs

    total_turns = await session.scalar(
        select(func.count(ActivityLogModel.id)).where(
            ActivityLogModel.entry_type == "system",
            ActivityLogModel.subtype == "agent_decision"
        )
    ) or 0

    total_actions = await session.scalar(
        select(func.count(ActivityLogModel.id)).where(
            ActivityLogModel.entry_type == "action"
        )
    ) or 0

    avg_turns = float(total_turns) / max(total_runs, 1)
    avg_actions = float(total_actions) / max(total_runs, 1)
    estimated_llm_cost = (total_turns * 0.0004) + (completed_runs * 0.0015)

    return AnalyticsResponse(
        total_runs=total_runs,
        active_runs=active_runs,
        completed_runs=completed_runs,
        total_turns=total_turns,
        total_actions=total_actions,
        avg_turns_per_run=round(avg_turns, 2),
        avg_actions_per_run=round(avg_actions, 2),
        estimated_llm_cost_usd=round(estimated_llm_cost, 5)
    )


async def _sync_run_status(session: AsyncSession, run: OrderRunModel) -> None:
    from datetime import datetime, UTC
    # Only sync if the run is active and has been starting for >30s or is running/sleeping/paused
    is_stale_starting = run.status == "starting" and (datetime.now(UTC) - run.created_at.replace(tzinfo=UTC)).total_seconds() > 30
    if run.status not in {"running", "sleeping", "paused"} and not is_stale_starting:
        return
    try:
        from temporalio.client import WorkflowExecutionStatus
        client = await get_temporal_client()
        handle = client.get_workflow_handle(run.temporal_workflow_id)
        desc = await handle.describe()
        if desc.status != WorkflowExecutionStatus.RUNNING:
            if desc.status == WorkflowExecutionStatus.COMPLETED:
                run.status = "completed"
            elif desc.status == WorkflowExecutionStatus.FAILED:
                run.status = "failed"
            elif desc.status == WorkflowExecutionStatus.CANCELED:
                run.status = "terminated"
            elif desc.status == WorkflowExecutionStatus.TERMINATED:
                run.status = "terminated"
            elif desc.status == WorkflowExecutionStatus.TIMED_OUT:
                run.status = "failed"
            else:
                run.status = "terminated"
            run.completed_at = datetime.now(UTC)
            await session.commit()
    except Exception:
        # If the workflow is not found in Temporal (terminated externally or history deleted)
        run.status = "terminated"
        run.completed_at = datetime.now(UTC)
        await session.commit()

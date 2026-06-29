from __future__ import annotations

from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.contracts import ACTION_NAMES
from app.models import SupervisorModel


DEFAULT_SUPERVISOR_NAME = "Default OrbitFlow"
LEGACY_SUPERVISOR_NAMES = (
    "Default Orbitflow",
    "Default WakeLine",
    "Default Order Sentinel",
    "Default Order Supervisor",
)

TEMPLATES = [
    {
        "name": "Default OrbitFlow",
        "base_instruction": (
            "Monitor this order from creation through completion. "
            "Escalate payment or logistics problems quickly, keep memory compact, "
            "and avoid contacting the customer unless the event history suggests it is useful."
        ),
        "default_wake_minutes": 360,
        "wake_aggressiveness": "normal",
    },
    {
        "name": "VIP High-Priority Supervisor",
        "base_instruction": (
            "This order belongs to a VIP customer. Check every event immediately. "
            "If any shipping delay or payment issue occurs, message the fulfillment and logistics "
            "teams immediately to escalate. Do not contact the customer directly; log internal "
            "priority notes instead."
        ),
        "default_wake_minutes": 30,
        "wake_aggressiveness": "high",
    },
    {
        "name": "Fraud Auditing & Payment Supervisor",
        "base_instruction": (
            "Focus strictly on the billing cycle. If payment fails, allow up to two retries. "
            "If it fails a third time, mark the order for fraud audit, alert the payments team, "
            "and put the supervisor to sleep until manual human review is recorded."
        ),
        "default_wake_minutes": 120,
        "wake_aggressiveness": "normal",
    },
    {
        "name": "Subscription Renewal Monitor",
        "base_instruction": (
            "This is a long-running recurring subscription order. Monitor it routinely. "
            "Sleep for long periods. Wake up only on payment confirmation failures or customer "
            "service queries, and notify the fulfillment team if delivery dates slip."
        ),
        "default_wake_minutes": 1440,
        "wake_aggressiveness": "low",
    },
]


async def seed_default_supervisor(session: AsyncSession) -> None:
    for t in TEMPLATES:
        existing = await session.scalar(select(SupervisorModel).where(SupervisorModel.name == t["name"]))
        if existing:
            continue
        
        # Check migrations only for the default supervisor
        if t["name"] == DEFAULT_SUPERVISOR_NAME:
            migrated = False
            for legacy_name in LEGACY_SUPERVISOR_NAMES:
                legacy = await session.scalar(select(SupervisorModel).where(SupervisorModel.name == legacy_name))
                if legacy:
                    legacy.name = DEFAULT_SUPERVISOR_NAME
                    await session.commit()
                    migrated = True
                    break
            if migrated:
                continue

        session.add(
            SupervisorModel(
                id=str(uuid4()),
                name=t["name"],
                base_instruction=t["base_instruction"],
                available_actions=list(ACTION_NAMES),
                default_wake_minutes=t["default_wake_minutes"],
                model_name=None,
                wake_aggressiveness=t["wake_aggressiveness"],
            )
        )
    await session.commit()

# OrbitFlow Technical Architecture

OrbitFlow is an event-driven AI agent orchestration system that uses stateful workflows to manage order lifecycles. It utilizes **Temporal** for durable task orchestration, **FastAPI** as the control plane, **PostgreSQL** as the queryable read-model cache, and a **Next.js** console interface.

---

## 🗺️ Architectural Concept

```mermaid
flowchart TD
  Operator([Operator Console UI]) <--> |NextJS Rewrite Proxy| API[FastAPI Control Plane]
  API --> |Read / Write Snapshot| DB[(PostgreSQL Read-Model)]
  API --> |Register & Signal| T[Temporal Server]
  
  T <--> |Polling Task Queue| Worker[Temporal Worker Process]
  Worker --> WF[Order Supervisor Workflow]
  WF --> |Execute I/O Tasks| Activities[Workflow Activities]
  
  Activities --> |SQL Inserts/Updates| DB
  Activities --> |Inference API| LLM[LLM Adapter: mock / groq / openai]
```

### Component Responsibility Split

* **FastAPI API**: Acts as a stateless coordinator. It registers supervisor definitions, bootstraps runs, exposes database queries, and forwards signals.
* **Temporal Server**: The stateful engine. It hosts workflow definitions, schedules retry intervals, maintains execution state, and processes event queues reliably.
* **Temporal Worker Process**: Executes the workflow loops and activity tasks.
* **PostgreSQL Database**: Serves as the query and rendering layer for the frontend console, avoiding performance bottlenecks on Temporal history queries.

---

## 🔄 Lifecycle of an Order Supervisor

### 1. Initialization
When an order run is initiated, FastAPI commits a record to the database with a `starting` status and starts a workflow in Temporal using a unique ID matching the format:
```text
order:{order_id}
```
The workflow instantly wakes up, processes its initial event (usually `order_created`), runs an agent reasoning turn, updates its compact memory, and enters a stateful sleep cycle.

### 2. The Supervision Turn Loop
At each wake-up interval, the workflow schedules the `run_supervisor_turn` activity:
1. **Context Assembly**: Gathers the supervisor template instructions, recent activity timeline slice, additional run instructions, and pending events.
2. **Inference**: Invokes the selected LLM provider (or mock adapter) using structured outputs.
3. **Persist State**: The agent returns its new memory summary, recommended state, and critical list. The workflow calls the `persist_run_state` activity to mirror this data in the SQL database.
4. **Sleep Schedule**: The workflow schedules a durable timer and falls asleep.

### 3. Dynamic Attention (Snooze Filters)
Rather than executing LLM reasoning runs for every minor event signal, OrbitFlow filters incoming events:

```mermaid
flowchart TD
  Event[Incoming Event Signal] --> Ingest[Signal: ingest_event]
  Ingest --> Check{Is Event in critical_events list OR is it a safety terminal event?}
  
  Check -->|Yes| Wake[Set workflow status: running & trigger reasoning cycle]
  Check -->|No| Snooze[Append event to SQL timeline log & stay asleep]
```

This attention mechanism keeps the supervisor sleeping when low-importance updates occur, preserving tokens and API quota.

---

## 🛠️ Reliability & Self-Healing

### 1. Robust Exception Fallbacks
If the LLM provider fails (due to connection timeouts, rate-limits, or validation failures), the workflow calls a safety fallback constructor. The supervisor registers a safety log note in the timeline, preserves its current memory summary, and sleeps for its default wake minutes instead of crashing.

### 2. Self-Healing Database Sync
Because Temporal workflows can be killed, canceled, or terminated externally (from the Temporal CLI or Dashboard), the SQL database status can become stranded (stuck in `sleeping` or `running`). 

OrbitFlow implements a self-healing check in its retrieval functions:
* When lists or detail views are requested, the backend queries Temporal for the active status of the workflow.
* If Temporal reports the workflow is no longer `RUNNING` (or if it does not exist), the backend immediately transitions the SQL row status to `terminated` and logs the completion timestamp.

---

## 📊 Analytics & Observability Pipeline

* **Calculated Costs**: Every decision turn is modeled at estimated GPT-4o-mini rates ($0.0004 per turn, with an additional $0.0015 context fee at finalization). The sum is exposed in the `/api/runs/analytics` endpoint.
* **Execution Efficiency**: Ratios trace decisions-per-run and tool-executions-per-run to detect loops or over-budget behavior before they scale.

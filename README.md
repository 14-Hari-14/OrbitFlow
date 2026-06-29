# OrbitFlow: Intelligent AI Order Supervision Console

OrbitFlow is a durable AI order supervision system designed to monitor, audit, and safeguard e-commerce orders from placement through final resolution. Built on top of **FastAPI**, **Next.js**, **Temporal**, and **PostgreSQL**, OrbitFlow runs dedicated, long-running AI supervisor agents inside durable workflows. 

Rather than running expensive continuous polling loops, OrbitFlow supervisors execute brief reasoning turns, define their own wake-up conditions, and sleep dynamically to minimize API costs and compute overhead.

---

## Distinct Capabilities

### 1. Dynamic Agent-Guided Attention (Snooze Control)
Instead of waking up on every single update, OrbitFlow supervisors dynamically dictate their own interest filters. At the end of each turn, the supervisor outputs a list of `critical_events`.
* **Snoozing**: Low-importance signals (e.g., standard confirmations) are quietly logged to the database but leave the workflow asleep.
* **Immediate Wake**: High-importance signals (or events explicitly requested in the supervisor's critical list) trigger an immediate reasoning turn.

### 2. Live Cost & Token Observability
OrbitFlow tracks the financial metrics of AI agents in real time:
* **Cost Estimations**: Computes API expenses based on input prompt context (~1.2K tokens) and output decisions (~350 tokens) per turn.
* **Decisions & Actions**: Monitors agent turns, execution efficiency ratios, and mocked tool actions.

### 3. Self-Healing State Synchronization
If a supervisor workflow is terminated, canceled, or fails externally in the Temporal orchestration engine, OrbitFlow's backend automatically repairs the PostgreSQL read-model. Stranded runs are healed and moved from the active list to the history logs on the next query.

### 4. Interactive Operator Workspace
* **Dark Mode Sync**: Supports a sleek dark mode toggled in the header, stored in the browser's local state.
* **Segmented Pages**: Separate live lists (`/active`) and archives (`/history`) with context-aware URL search bars.

---

## The Tech Stack

* **Orchestration**: Temporal Python SDK (Stateful retry loops and durable timers)
* **Backend API**: FastAPI (SQLAlchemy + AsyncPG)
* **Console UI**: Next.js App Router (Vanilla CSS, custom dark mode, and backdrop filters)
* **Database**: PostgreSQL (Docker-backed container)
* **LLM Engine**: Pluggable adapter supporting `mock`, `groq`, and `openai` models

---

## Installation & Setup

### 1. Clone & Configure Environment
Create your local environment file in the project root:
```bash
cd /home/hari/Computer_Science/projects/OrbitFlow
cp .env.example .env
```

### 2. Launch Local Database & Temporal Services
Make sure Docker is running, then launch the stack.
```bash
docker compose up -d
```
* **PostgreSQL**: Accessible at `localhost:5434` (mapped to avoid conflicts on host 5432)
* **Temporal Server**: Listens on `localhost:7233`
* **Temporal Dashboard**: Accessible at `http://localhost:8080`

### 3. Initialize Python Backend
We recommend using a virtual environment inside the backend directory:
```bash
cd /home/hari/Computer_Science/projects/OrbitFlow/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

### 4. Initialize Node Frontend
Install dependencies for the Next.js operator application:
```bash
cd /home/hari/Computer_Science/projects/OrbitFlow/frontend
npm install
```

---

## Running the Application

To run OrbitFlow, you will need to start three terminal windows:

### Terminal 1: FastAPI Control Plane
Start the FastAPI server on port `8001` (to match Next.js proxy configs):
```bash
cd /home/hari/Computer_Science/projects/OrbitFlow/backend
source .venv/bin/activate
uvicorn app.main:app --port 8001
```
*Verify API health at [http://127.0.0.1:8001/health](http://127.0.0.1:8001/health)*

### Terminal 2: Temporal Worker Daemon
Workflows and activities will not progress unless the worker daemon is running:
```bash
cd /home/hari/Computer_Science/projects/OrbitFlow/backend
source .venv/bin/activate
python -m app.temporal.worker
```

### Terminal 3: Next.js Frontend Console
Launch the Next.js development server:
```bash
cd /home/hari/Computer_Science/projects/OrbitFlow/frontend
npm run dev
```
*Open [http://localhost:3000](http://localhost:3000) to view your console.*

---

## Operator Walkthrough

1. **Bootstrap a Supervisor**: Select a template (`VIP High-Priority`, `Fraud Auditing`, `Subscription renewal`, or `Default OrbitFlow`) on the dashboard. The form pre-populates with the ruleset.
2. **Start an Order**: Input a unique Order ID and submit. OrbitFlow immediately spins up a durable Temporal workflow.
3. **Simulate Lifecycle Events**: Inject events from the simulator panel (e.g. `payment_confirmed`, `shipment_delayed`, or `refund_processed`).
4. **Inspect Live Metrics**: Observe the compact memory summary, the critical events list, and the live LLM billing estimates.

---

## API Endpoints

### Template Configuration
* `POST /api/supervisors` - Register a new supervisor configuration
* `GET /api/supervisors` - List all templates
* `GET /api/supervisors/{id}` - Fetch details of a single supervisor template

### Supervisor Run Controls
* `POST /api/runs` - Instantiate a new order supervisor workflow
* `GET /api/runs` - List runs in the system
* `GET /api/runs/analytics` - Query global cost and performance metrics
* `GET /api/runs/{run_id}` - Retrieve timeline logs and memory state for a run
* `POST /api/runs/{run_id}/events` - Signal an order event to the supervisor
* `POST /api/runs/{run_id}/instructions` - Append runtime instructions
* `POST /api/runs/{run_id}/interrupt` - Wake up supervisor for an immediate turn
* `POST /api/runs/{run_id}/pause` - Halt reasoning turns (events are still logged)
* `POST /api/runs/{run_id}/resume` - Resume supervisor reasoning
* `POST /api/runs/{run_id}/terminate` - Forcefully terminate and finalize a run

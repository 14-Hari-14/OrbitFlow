"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";

import { createRun, createSupervisor, getAnalytics, listRuns, listSupervisors, type Analytics, type Run, type Supervisor } from "@/lib/api";
import { SectionCard } from "@/components/section-card";
import { StatusPill } from "@/components/status-pill";

const requiredActions = [
  "message_fulfillment_team",
  "message_payments_team",
  "message_logistics_team",
  "message_customer",
  "create_internal_note",
];

function formatDate(value: string | null) {
  if (!value) return "Not scheduled";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function DashboardClient() {
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [templateName, setTemplateName] = useState("Delay Escalation Supervisor");
  const [baseInstruction, setBaseInstruction] = useState(
    "Prioritize quick detection of payment or logistics issues. Keep memory compact. Only message the customer when the event history justifies it.",
  );
  const [defaultWakeMinutes, setDefaultWakeMinutes] = useState("360");
  const [modelName, setModelName] = useState("");
  const [wakeAggressiveness, setWakeAggressiveness] = useState<"low" | "normal" | "high">("normal");

  const [selectedSupervisorId, setSelectedSupervisorId] = useState("");
  const [orderId, setOrderId] = useState("order-1001");
  const [customerName, setCustomerName] = useState("Aditi Rao");
  const [orderAmount, setOrderAmount] = useState("149.99");
  const [priorityNote, setPriorityNote] = useState("VIP customer, keep communication crisp.");
  const [initialInstructions, setInitialInstructions] = useState("If shipment is delayed, escalate immediately.");
  
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  async function refreshData() {
    try {
      const [supervisorData, runData, analyticsData] = await Promise.all([listSupervisors(), listRuns(), getAnalytics()]);
      setSupervisors(supervisorData);
      setRuns(runData);
      setAnalytics(analyticsData);
      if (!selectedSupervisorId && supervisorData[0]) {
        setSelectedSupervisorId(supervisorData[0].id);
        setInitialInstructions(supervisorData[0].base_instruction);
      }
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshData();
    const interval = window.setInterval(() => {
      void refreshData();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [selectedSupervisorId]);

  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q")?.toLowerCase() || "";

  const filteredRuns = runs.filter((run) => {
    if (!searchQuery) return true;
    return (
      run.order_id.toLowerCase().includes(searchQuery) ||
      run.order_context.customer_name?.toString().toLowerCase().includes(searchQuery) ||
      run.last_decision_summary.toLowerCase().includes(searchQuery) ||
      run.order_state.toLowerCase().includes(searchQuery)
    );
  });

  const activeRuns = filteredRuns.filter((run) => ["starting", "running", "sleeping", "paused"].includes(run.status));
  const completedRuns = filteredRuns.filter((run) => !["starting", "running", "sleeping", "paused"].includes(run.status));

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-8 md:px-8">
      {/* Hero Section */}
      <section className="panel grain relative overflow-hidden rounded-[2.5rem] px-8 py-12 shadow-sm md:px-12 md:py-16">
        <div className="relative z-10 max-w-4xl">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-clay/20 bg-clay/10 px-4 py-1.5 text-xs font-semibold tracking-wider text-clay uppercase">
            <span className="h-2 w-2 rounded-full bg-clay animate-pulse" />
            Temporal Orchestrated AI
          </div>
          <h1 className="mt-6 font-[var(--font-heading)] text-5xl font-extrabold tracking-tight text-ink md:text-7xl leading-tight">
            OrbitFlow keeps each order under deliberate watch.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/70">
            Durable workflow supervisors powered by AI. OrbitFlow monitors order lifecycles, reviews histories, maintains compact memory states, and schedules deliberate sleep/wake cycles.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <a href="#start-run-form" className="button-primary font-semibold shadow-md shadow-clay/10">
              Start Order Run
            </a>
            <a href="http://localhost:8080" target="_blank" rel="noopener noreferrer" className="button-secondary font-semibold">
              Open Temporal Console
            </a>
          </div>
        </div>
      </section>

      {/* Current Footprint Stats Section */}
      <section id="footprint" className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col justify-between rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-ink/40">Active Tasks</p>
            <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{activeRuns.length}</p>
          </div>
          <p className="mt-4 text-xs font-medium text-clay">Currently running under Temporal</p>
        </div>
        <div className="flex flex-col justify-between rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-ink/40">Supervisors</p>
            <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{supervisors.length}</p>
          </div>
          <p className="mt-4 text-xs font-medium text-ink/50">Active configuration templates</p>
        </div>
        <div className="flex flex-col justify-between rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-ink/40">Completed Runs</p>
            <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{completedRuns.length}</p>
          </div>
          <p className="mt-4 text-xs font-medium text-pine">Completed order lifecycles</p>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <SectionCard title="Create Template" eyebrow="Supervisor setup">
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              startTransition(() => {
                void createSupervisor({
                  name: templateName,
                  base_instruction: baseInstruction,
                  available_actions: requiredActions,
                  default_wake_minutes: Number(defaultWakeMinutes),
                  model_name: modelName || null,
                  wake_aggressiveness: wakeAggressiveness,
                })
                  .then(() => refreshData())
                  .catch((cause) => setError(cause instanceof Error ? cause.message : "Failed to create supervisor"));
              });
            }}
          >
            <input className="field" value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="Supervisor name" />
            <textarea
              className="field min-h-36"
              value={baseInstruction}
              onChange={(event) => setBaseInstruction(event.target.value)}
              placeholder="Base instruction"
            />
            <div className="grid gap-4 md:grid-cols-3">
              <input
                className="field"
                value={defaultWakeMinutes}
                onChange={(event) => setDefaultWakeMinutes(event.target.value)}
                placeholder="Default wake minutes"
              />
              <input className="field" value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="Model override (optional)" />
              <select className="field" value={wakeAggressiveness} onChange={(event) => setWakeAggressiveness(event.target.value as "low" | "normal" | "high")}>
                <option value="low">Low wake</option>
                <option value="normal">Normal wake</option>
                <option value="high">High wake</option>
              </select>
            </div>
            <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-ink/70">
              Required actions stay fixed in the POC and are logged to the single activity timeline.
            </p>
            <button className="button-primary" disabled={isPending}>
              {isPending ? "Saving…" : "Save Supervisor Template"}
            </button>
          </form>
        </SectionCard>

        <SectionCard title="Start Run" eyebrow="Order entry" className="scroll-mt-6" id="start-run-form">
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              startTransition(() => {
                void createRun({
                  supervisor_id: selectedSupervisorId,
                  order_id: orderId,
                  order_context: {
                    customer_name: customerName,
                    amount_usd: Number(orderAmount),
                    priority_note: priorityNote,
                  },
                  initial_instructions: initialInstructions
                    .split("\n")
                    .map((item) => item.trim())
                    .filter(Boolean),
                })
                  .then((run) => {
                    window.location.href = `/runs/${run.id}`;
                  })
                  .catch((cause) => setError(cause instanceof Error ? cause.message : "Failed to create run"));
              });
            }}
          >
            <select
              className="field"
              value={selectedSupervisorId}
              onChange={(event) => {
                const val = event.target.value;
                setSelectedSupervisorId(val);
                const s = supervisors.find((item) => item.id === val);
                if (s) {
                  setInitialInstructions(s.base_instruction);
                }
              }}
            >
              <option value="">Select a supervisor template</option>
              {supervisors.map((supervisor) => (
                <option key={supervisor.id} value={supervisor.id}>
                  {supervisor.name}
                </option>
              ))}
            </select>
            <div className="grid gap-4 md:grid-cols-2">
              <input className="field" value={orderId} onChange={(event) => setOrderId(event.target.value)} placeholder="Order ID" />
              <input className="field" value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Customer name" />
              <input className="field" value={orderAmount} onChange={(event) => setOrderAmount(event.target.value)} placeholder="Amount" />
              <input className="field" value={priorityNote} onChange={(event) => setPriorityNote(event.target.value)} placeholder="Priority note" />
            </div>
            <textarea
              className="field min-h-28"
              value={initialInstructions}
              onChange={(event) => setInitialInstructions(event.target.value)}
              placeholder="Per-run instructions, one per line"
            />
            <button className="button-primary" disabled={isPending || !selectedSupervisorId}>
              {isPending ? "Starting…" : "Start Order Run"}
            </button>
          </form>
        </SectionCard>
      </div>

      {/* Observability & Analytics */}
      <SectionCard title="Observability & Analytics" eyebrow="Cost & Execution Metrics">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[1.4rem] border border-black/5 bg-canvas/30 p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink/40">Estimated API Cost</p>
            <p className="mt-2.5 text-3xl font-extrabold text-ink">${analytics?.estimated_llm_cost_usd?.toFixed(5) || "0.00000"}</p>
            <p className="mt-1 text-[10px] text-ink/50">Based on GPT-4o-mini rates</p>
          </div>
          <div className="rounded-[1.4rem] border border-black/5 bg-canvas/30 p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink/40">Total Agent Turns</p>
            <p className="mt-2.5 text-3xl font-extrabold text-ink">{analytics?.total_turns || 0}</p>
            <p className="mt-1 text-[10px] text-ink/50">Total LLM calls executed</p>
          </div>
          <div className="rounded-[1.4rem] border border-black/5 bg-canvas/30 p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink/40">Avg Turns / Run</p>
            <p className="mt-2.5 text-3xl font-extrabold text-ink">{analytics?.avg_turns_per_run || 0}</p>
            <p className="mt-1 text-[10px] text-ink/50">Average supervisor cycles</p>
          </div>
          <div className="rounded-[1.4rem] border border-black/5 bg-canvas/30 p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink/40">Total Tools Executed</p>
            <p className="mt-2.5 text-3xl font-extrabold text-ink">{analytics?.total_actions || 0}</p>
            <p className="mt-1 text-[10px] text-ink/50">Mocked actions committed</p>
          </div>
        </div>

        {/* Visual Charts / Stats bar */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2 border-t border-black/5 pt-6">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink/65 mb-4">Workflow Execution Efficiency</h4>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-ink mb-1.5">
                  <span>Average Decisions per Run</span>
                  <span>{analytics?.avg_turns_per_run || 0} / 12 max</span>
                </div>
                <div className="h-2 w-full bg-sand rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-clay transition-all duration-500 rounded-full" 
                    style={{ width: `${Math.min(((analytics?.avg_turns_per_run || 0) / 12) * 100, 100)}%` }} 
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-ink mb-1.5">
                  <span>Average Tools called per Run</span>
                  <span>{analytics?.avg_actions_per_run || 0} / 5 max</span>
                </div>
                <div className="h-2 w-full bg-sand rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-pine transition-all duration-500 rounded-full" 
                    style={{ width: `${Math.min(((analytics?.avg_actions_per_run || 0) / 5) * 100, 100)}%` }} 
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-canvas/20 p-4 border border-black/5 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink/65 mb-2">Cost & Observation Summary</h4>
              <p className="text-xs leading-relaxed text-ink/60 font-medium">
                Estimated LLM Cost compiles input prompt context (~1.2K tokens) and parsed output decisions (~350 tokens) per turn. OrbitFlow's dynamic event classification keeps supervisors asleep, saving you tokens and reducing database polling overhead.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs font-semibold text-ink/40 border-t border-black/5 pt-3">
              <span>Currency: USD</span>
              <span>Last refreshed: live</span>
            </div>
          </div>
        </div>
      </SectionCard>

    </main>
  );
}

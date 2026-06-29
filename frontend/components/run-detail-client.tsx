"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { eventOptions, getRun, postCommand, postInstruction, postRunEvent, type ActivityEntry, type RunDetail } from "@/lib/api";
import { StatusPill } from "@/components/status-pill";

function formatDate(value: string | null) {
  if (!value) return "Not scheduled";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDateTimeVerbose(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(value));
}

function looksLikeIsoDate(value: string) {
  return !Number.isNaN(Date.parse(value)) && /[tT]/.test(value);
}

function formatPayloadValue(value: unknown): string {
  if (typeof value === "string") {
    return looksLikeIsoDate(value) ? formatDateTimeVerbose(value) : value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value === null) {
    return "None";
  }
  return JSON.stringify(value, null, 2);
}

function renderPayload(payload: Record<string, unknown>) {
  return (
    <dl className="mt-2 grid gap-2 rounded-xl bg-black/[0.03] p-3 text-xs text-ink/70">
      {Object.entries(payload).map(([key, value]) => (
        <div key={key} className="grid gap-0.5 border-b border-black/[0.04] pb-2 last:border-b-0 last:pb-0">
          <dt className="text-[10px] uppercase tracking-wider text-ink/40 font-semibold">{key.replaceAll("_", " ")}</dt>
          {typeof value === "object" && value !== null && !Array.isArray(value) ? (
            <dd className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-white/70 p-2 font-[var(--font-mono)] text-[10px] border border-black/5">
              {JSON.stringify(value, null, 2)}
            </dd>
          ) : (
            <dd className="leading-5">{formatPayloadValue(value)}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

function entryIcon(entry: ActivityEntry) {
  if (entry.entry_type === "action") {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-clay text-white shadow-sm shadow-clay/10">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      </div>
    );
  }
  if (entry.entry_type === "final_output") {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/10">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
    );
  }
  if (entry.entry_type === "instruction") {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500 text-white shadow-sm shadow-indigo-500/10">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
    );
  }
  if (entry.entry_type === "event") {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-pine text-white shadow-sm shadow-pine/10">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      </div>
    );
  }
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/10 text-ink/60">
      <span className="h-2.5 w-2.5 rounded-full bg-ink/40" />
    </div>
  );
}

export function RunDetailClient({ runId }: { runId: string }) {
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [eventType, setEventType] = useState("payment_confirmed");
  const [eventSummary, setEventSummary] = useState("Payment completed successfully.");
  const [eventPayload, setEventPayload] = useState("{\n  \"source\": \"simulator\"\n}");
  const [instruction, setInstruction] = useState("For this order, prioritize speed over cost.");
  const [commandReason, setCommandReason] = useState("");

  async function refreshDetail() {
    try {
      const next = await getRun(runId);
      setDetail(next);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load run");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshDetail();
    const interval = window.setInterval(() => {
      void refreshDetail();
    }, 4000);
    return () => window.clearInterval(interval);
  }, [runId]);

  function parsePayload() {
    try {
      return JSON.parse(eventPayload) as Record<string, unknown>;
    } catch {
      throw new Error("Event payload must be valid JSON");
    }
  }

  const run = detail?.run;
  const customerName = run?.order_context?.customer_name?.toString() || "Unknown Customer";
  const customerEmail = `${customerName.toLowerCase().replace(/\s+/g, ".")}@example.com`;
  const amountUsd = Number(run?.order_context?.amount_usd || 0);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 md:px-8">
      {/* Top Banner Navigation & Order Title */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/5 pb-6">
        <div>
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-clay hover:opacity-85">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to dashboard
          </Link>
          <div className="mt-3 flex items-center gap-3.5">
            <h1 className="font-[var(--font-heading)] text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
              {run?.order_id ?? "Loading run…"}
            </h1>
            {run ? <StatusPill value={run.status} /> : null}
          </div>
          <p className="mt-2 text-xs font-medium text-ink/40">
            Durable Workflow Run ID: <span className="font-mono text-[10px] bg-black/5 px-2 py-0.5 rounded">{run?.id || "None"}</span>
          </p>
        </div>
        
        {/* Quick Action Invoices / Downloads */}
        {run && run.status === "completed" && (
          <div className="flex gap-2">
            <button className="button-primary text-xs shadow-md shadow-clay/10">Download Summary Report</button>
          </div>
        )}
      </div>

      {error ? <p className="rounded-2xl bg-rose-100 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {loading && !detail ? <p className="text-sm text-ink/60">Loading run details...</p> : null}

      {run ? (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          {/* LEFT COLUMN: Order Items, Interactive Actions, Timeline */}
          <div className="flex flex-col gap-6">
            
            {/* Order Details (resembling the mockup) */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <h2 className="font-[var(--font-heading)] text-xl font-bold text-ink">Order Details</h2>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs text-ink/80">
                  <thead>
                    <tr className="border-b border-black/5 pb-2 text-[10px] uppercase tracking-wider text-ink/40 font-bold">
                      <th className="py-2">Item ID</th>
                      <th className="py-2">Product Name</th>
                      <th className="py-2 text-center">Qty</th>
                      <th className="py-2 text-right">Price</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-black/[0.02]">
                      <td className="py-3 font-mono text-[10px] text-ink/50">#OR-9912</td>
                      <td className="py-3 font-medium">OrbitFlow Agent Supervisor License Tier</td>
                      <td className="py-3 text-center">x1</td>
                      <td className="py-3 text-right">${amountUsd.toFixed(2)}</td>
                      <td className="py-3 text-right font-semibold">${amountUsd.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Paid by Customer info */}
              <div className="mt-6 border-t border-black/5 pt-4 text-xs">
                <div className="flex justify-between py-1 text-ink/65">
                  <span>Subtotal</span>
                  <span>${amountUsd.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1 text-ink/65">
                  <span>Monitoring Fee (Simulated)</span>
                  <span>$0.00</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-black/5 pt-2 text-sm font-extrabold text-ink">
                  <span>Total Paid by Customer</span>
                  <span>${amountUsd.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Timeline & Activities (Mockup style with comment posting box at the top) */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="font-[var(--font-heading)] text-xl font-bold text-ink">Supervisor Timeline</h2>
                <span className="text-[10px] uppercase tracking-wider font-bold text-ink/35">
                  {detail.activities.length} entries recorded
                </span>
              </div>

              {/* Comments posting style box for Manual Instructions */}
              <form
                className="mb-8 rounded-2xl border border-black/5 bg-canvas/30 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  startTransition(() => {
                    void postInstruction(runId, { instruction })
                      .then(() => {
                        setInstruction("");
                        void refreshDetail();
                      })
                      .catch((cause) => setError(cause instanceof Error ? cause.message : "Failed to add instruction"));
                  });
                }}
              >
                <label className="text-[10px] uppercase tracking-wider font-semibold text-ink/40 block mb-2">
                  Direct Supervisor Comment (Instruct AI on the fly)
                </label>
                <textarea
                  className="w-full rounded-xl border border-black/5 bg-white p-3 text-xs text-ink outline-none transition focus:border-clay/50 resize-none h-20"
                  value={instruction}
                  onChange={(event) => setInstruction(event.target.value)}
                  placeholder="Type an override instruction (e.g. 'Escalate shipment problems immediately')..."
                  disabled={isPending}
                />
                <div className="mt-3 flex justify-end">
                  <button className="button-primary text-xs font-semibold px-4 py-2" disabled={isPending || !instruction.trim()}>
                    Post Instruction
                  </button>
                </div>
              </form>

              {/* Timeline Tree */}
              <div className="relative border-l-2 border-black/5 ml-4 pl-6 space-y-8">
                {detail.activities.map((entry) => (
                  <div key={entry.id} className="relative">
                    {/* Node Dot Icon */}
                    <div className="absolute -left-[41px] top-0.5">
                      {entryIcon(entry)}
                    </div>
                    
                    {/* Entry Content */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ink/35">
                          {entry.entry_type} / {entry.subtype.replaceAll("_", " ")}
                        </span>
                        <span className="text-[10px] font-medium text-ink/40">
                          {formatDateTimeVerbose(entry.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-ink">{entry.summary}</p>
                      
                      {Object.keys(entry.payload).length > 0 ? renderPayload(entry.payload) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: Customer Information, Control Panel, LLM State */}
          <div className="flex flex-col gap-6">
            
            {/* Customer Information Card */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <h2 className="font-[var(--font-heading)] text-lg font-bold text-ink">Customer Information</h2>
              <div className="mt-4 space-y-4 text-xs text-ink/80">
                <div className="border-b border-black/[0.03] pb-3">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Customer Name</p>
                  <p className="mt-1 font-semibold text-ink">{customerName}</p>
                </div>
                <div className="border-b border-black/[0.03] pb-3">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Email Address</p>
                  <p className="mt-1 font-semibold text-ink">{customerEmail}</p>
                </div>
                <div className="border-b border-black/[0.03] pb-3">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Priority Note</p>
                  <p className="mt-1 font-medium leading-relaxed">
                    {run.order_context?.priority_note?.toString() || "None provided"}
                  </p>
                </div>
                <div className="border-b border-black/[0.03] pb-3">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Order State Status</p>
                  <p className="mt-1 font-bold text-clay uppercase tracking-wider text-[11px]">{run.order_state}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Next Scheduled Wake</p>
                  <p className="mt-1 font-semibold text-ink">{formatDate(run.next_wake_at)}</p>
                </div>
              </div>
            </div>

            {/* Run Snapshot / AI Memory Card */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <h2 className="font-[var(--font-heading)] text-lg font-bold text-ink">AI Supervisor Memory</h2>
              <div className="mt-4 space-y-4 text-xs text-ink/80">
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Last Turn Decision</p>
                  <p className="mt-1.5 leading-relaxed bg-canvas/30 rounded-xl p-3 border border-black/5 font-medium">
                    {run.last_decision_summary}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Compact rolling Summary</p>
                  <p className="mt-1.5 leading-relaxed bg-canvas/30 rounded-xl p-3 border border-black/5 font-medium whitespace-pre-wrap">
                    {run.memory_summary || "Memory will compile after the first agent turn."}
                  </p>
                </div>
                {run.extra_instructions.length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35 mb-2">Live Directives</p>
                    <div className="flex flex-wrap gap-1.5">
                      {run.extra_instructions.map((item, idx) => (
                        <span key={idx} className="rounded-full bg-clay/10 px-2.5 py-1 text-[10px] font-semibold text-clay border border-clay/10">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Event Simulator (Inject Quick Events) */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <h2 className="font-[var(--font-heading)] text-lg font-bold text-ink mb-1">Simulator Panel</h2>
              <p className="text-[10px] font-medium text-ink/40 mb-4">Inject mock events to evaluate supervisor wake/sleep actions.</p>
              
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  startTransition(() => {
                    void postRunEvent(runId, {
                      event_type: eventType,
                      summary: eventSummary,
                      payload: parsePayload(),
                    })
                      .then(() => refreshDetail())
                      .catch((cause) => setError(cause instanceof Error ? cause.message : "Failed to send event"));
                  });
                }}
              >
                <div>
                  <label className="text-[10px] uppercase tracking-wider font-semibold text-ink/45 block mb-1">Event Type</label>
                  <select className="field text-xs py-2 px-3 bg-canvas/40" value={eventType} onChange={(event) => setEventType(event.target.value)}>
                    {eventOptions.map((opt) => (
                      <option key={opt} value={opt}>{opt.replaceAll("_", " ")}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider font-semibold text-ink/45 block mb-1">Summary</label>
                  <input className="field text-xs py-2 px-3 bg-canvas/40" value={eventSummary} onChange={(event) => setEventSummary(event.target.value)} placeholder="Brief summary" />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider font-semibold text-ink/45 block mb-1">Payload (JSON)</label>
                  <textarea className="field font-mono text-[10px] p-3 h-20 bg-canvas/40 leading-normal" value={eventPayload} onChange={(event) => setEventPayload(event.target.value)} />
                </div>
                <button className="button-secondary w-full text-xs font-semibold py-2.5" disabled={isPending}>
                  Inject Event
                </button>
              </form>
            </div>

            {/* Workflow Control Operations (Interrupt, Pause, Resume, Terminate) */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <h2 className="font-[var(--font-heading)] text-lg font-bold text-ink mb-1">Supervisor Controls</h2>
              <p className="text-[10px] font-medium text-ink/40 mb-4">Send control signals directly to the Temporal workflow.</p>
              
              <div className="space-y-4">
                <input
                  className="field text-xs py-2.5 px-3 bg-canvas/40"
                  value={commandReason}
                  onChange={(event) => setCommandReason(event.target.value)}
                  placeholder="Reason for signal (optional)"
                />
                <div className="grid grid-cols-2 gap-2">
                  {(["interrupt", "pause", "resume", "terminate"] as const).map((cmd) => (
                    <button
                      key={cmd}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition uppercase tracking-wider text-center ${
                        cmd === "terminate" 
                          ? "bg-rose-50 text-rose-600 border-rose-100 hover:bg-rose-100" 
                          : "border-black/5 bg-canvas/30 text-ink/75 hover:bg-canvas"
                      }`}
                      disabled={isPending}
                      onClick={(event) => {
                        event.preventDefault();
                        startTransition(() => {
                          void postCommand(runId, cmd, commandReason)
                            .then(() => {
                              setCommandReason("");
                              void refreshDetail();
                            })
                            .catch((cause) => setError(cause instanceof Error ? cause.message : `Failed to ${cmd} run`));
                        });
                      }}
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Final Completion Output */}
            <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
              <h2 className="font-[var(--font-heading)] text-lg font-bold text-ink">End-of-Run Summary</h2>
              <div className="mt-4 space-y-4 text-xs text-ink/80">
                <div className="bg-canvas/30 rounded-xl p-3 border border-black/5">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Final Evaluation</p>
                  <p className="mt-1 font-medium leading-relaxed">{run.final_summary || "Pending workflow completion..."}</p>
                </div>
                <div className="bg-canvas/30 rounded-xl p-3 border border-black/5">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Key Learnings</p>
                  <p className="mt-1 font-medium leading-relaxed">{run.final_learnings || "Pending workflow completion..."}</p>
                </div>
                <div className="bg-canvas/30 rounded-xl p-3 border border-black/5">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-ink/35">Recommendations</p>
                  <p className="mt-1 font-medium leading-relaxed">{run.final_recommendations || "Pending workflow completion..."}</p>
                </div>
              </div>
            </div>

          </div>
        </div>
      ) : null}
    </main>
  );
}

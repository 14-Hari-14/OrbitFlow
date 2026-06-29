"use client";

import Link from "next/link";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { listRuns, type Run } from "@/lib/api";
import { SectionCard } from "@/components/section-card";
import { StatusPill } from "@/components/status-pill";

function formatDate(value: string | null) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function HistoryRunsView() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q")?.toLowerCase() || "";

  async function refreshData() {
    try {
      const data = await listRuns();
      setRuns(data);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load history");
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
  }, []);

  const completedRuns = runs
    .filter((run) => !["starting", "running", "sleeping", "paused"].includes(run.status))
    .filter((run) => {
      if (!searchQuery) return true;
      return (
        run.order_id.toLowerCase().includes(searchQuery) ||
        run.order_context.customer_name?.toString().toLowerCase().includes(searchQuery) ||
        run.final_summary?.toLowerCase().includes(searchQuery) ||
        run.last_decision_summary.toLowerCase().includes(searchQuery) ||
        run.order_state.toLowerCase().includes(searchQuery)
      );
    });

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 md:px-8 animate-fade-in">
      <div className="flex flex-col gap-1 border-b border-black/5 pb-6">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-clay hover:opacity-85">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to dashboard
        </Link>
        <h1 className="mt-3 font-[var(--font-heading)] text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
          History Log
        </h1>
        <p className="mt-1 text-sm text-ink/50">
          Archive logs of completed and terminated supervisor lifecycles.
        </p>
      </div>

      {error ? <p className="rounded-2xl bg-rose-100 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid gap-6">
        <SectionCard title="Completed Runs" eyebrow="Audit Archive">
          <div className="grid gap-4">
            {loading && completedRuns.length === 0 ? <p className="text-sm text-ink/60">Loading history logs…</p> : null}
            {!loading && completedRuns.length === 0 ? (
              <p className="text-sm text-ink/60 p-6 bg-canvas/30 rounded-2xl border border-black/5 text-center">
                No completed runs found {searchQuery ? `matching "${searchQuery}"` : "yet"}.
              </p>
            ) : null}
            <div className="grid gap-4 md:grid-cols-2">
              {completedRuns.map((run) => (
                <Link
                  key={run.id}
                  href={`/runs/${run.id}`}
                  className="rounded-[1.6rem] border border-black/5 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-pine hover:shadow-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.03] pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] font-bold text-ink/35">{run.order_id}</p>
                      <h3 className="mt-2 text-lg font-bold text-ink">{run.final_summary || run.last_decision_summary}</h3>
                    </div>
                    <StatusPill value={run.status} />
                  </div>
                  
                  <div className="mt-4 space-y-3">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-ink/30">Learnings Overview</span>
                      <p className="mt-0.5 text-xs text-ink/75 leading-relaxed font-medium">
                        {run.final_learnings || "Final learnings completed cleanly."}
                      </p>
                    </div>
                    
                    <div className="flex justify-between items-center text-xs border-t border-black/[0.02] pt-3 text-ink/60">
                      <span>Order State: <strong className="text-clay font-bold">{run.order_state}</strong></span>
                      <span>Finished: <strong>{formatDate(run.completed_at)}</strong></span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>
    </main>
  );
}

export default function HistoryRunsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-ink/50 animate-pulse">Loading history logs...</div>}>
      <HistoryRunsView />
    </Suspense>
  );
}

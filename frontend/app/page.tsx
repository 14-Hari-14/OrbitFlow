import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard-client";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-ink/50 animate-pulse">Loading dashboard...</div>}>
      <DashboardClient />
    </Suspense>
  );
}


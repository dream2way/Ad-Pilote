"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Gauge, Shield, Sparkles, Workflow } from "lucide-react";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";

export default function AiUsageMonitoringPage() {
  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Usage Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track AdPilot AI assistant queries, automated audits, and token consumption by tenant.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Admin Dashboard</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="AI Queries (30d)"
          value="84,200"
          valueColor="blue"
          icon={<Sparkles className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Automated Audits"
          value="12,410"
          icon={<Workflow className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Avg. Response Time"
          value="1.4s"
          icon={<Gauge className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Safety Guardrail Blocks"
          value="0"
          icon={<Shield className="h-3.5 w-3.5" />}
        />
      </div>
    </div>
  );
}

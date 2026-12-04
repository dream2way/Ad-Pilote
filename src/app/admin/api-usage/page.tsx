"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Component,
  Gauge,
} from "lucide-react";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";

export default function ApiUsageMonitoringPage() {
  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Meta Marketing API Usage Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track rate limits, endpoint latency, and webhook delivery across tenants.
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
          label="24h API Calls"
          value="1,42,800"
          valueColor="blue"
          icon={<Component className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Avg. Latency"
          value="184 ms"
          icon={<Gauge className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Rate Limit Headroom"
          value="78%"
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="4xx / 5xx Errors"
          value="0.08%"
          icon={<AlertCircle className="h-3.5 w-3.5" />}
        />
      </div>
    </div>
  );
}

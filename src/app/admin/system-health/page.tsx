"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface CoreServiceHealth {
  id: string;
  service: string;
  region: string;
  uptime: string;
  queueDepth: string;
  status: "Healthy";
}

const CORE_SERVICES: CoreServiceHealth[] = [
  {
    id: "svc-insights",
    service: "Meta Insights Sync Worker",
    region: "ap-south-1 (Mumbai)",
    uptime: "99.96%",
    queueDepth: "12 jobs",
    status: "Healthy",
  },
  {
    id: "svc-webhook",
    service: "Lead Webhook Ingestor",
    region: "ap-south-1 (Mumbai)",
    uptime: "99.99%",
    queueDepth: "0 jobs",
    status: "Healthy",
  },
  {
    id: "svc-automation",
    service: "AI Automation Evaluator",
    region: "ap-south-1 (Mumbai)",
    uptime: "99.94%",
    queueDepth: "4 jobs",
    status: "Healthy",
  },
];

const PAGE_SIZE = 10;

export default function SystemHealthMonitoringPage() {
  const [page, setPage] = useState(1);

  const paginatedServices = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return CORE_SERVICES.slice(start, start + PAGE_SIZE);
  }, [page]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            System Health Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time status of background sync workers, Meta webhooks, and database clusters.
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

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Core Services
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Infrastructure health checks.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Service</th>
                <th className="px-3 py-3">Region</th>
                <th className="px-3 py-3">Uptime (30d)</th>
                <th className="px-3 py-3">Queue Depth</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedServices.map((svc) => (
                <tr key={svc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 text-slate-800 dark:text-slate-200">
                    {svc.service}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{svc.region}</td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {svc.uptime}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {svc.queueDepth}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge label={svc.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={CORE_SERVICES.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

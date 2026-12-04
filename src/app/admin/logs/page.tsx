"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface GlobalAuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  organization: string;
  event: string;
  severity: "Info" | "Audit";
}

const GLOBAL_AUDIT_EVENTS: GlobalAuditEvent[] = [
  {
    id: "evt-1",
    timestamp: "Today, 09:40 IST",
    actor: "System Worker",
    organization: "Global",
    event: "Meta Marketing API v21.0 schema check passed",
    severity: "Info",
  },
  {
    id: "evt-2",
    timestamp: "Today, 08:12 IST",
    actor: "Super Admin",
    organization: "Dream2Way Digital",
    event: "Verified Agency Suite quota limits",
    severity: "Audit",
  },
];

const PAGE_SIZE = 10;

export default function PlatformActivityLogsPage() {
  const [page, setPage] = useState(1);

  const paginatedEvents = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return GLOBAL_AUDIT_EVENTS.slice(start, start + PAGE_SIZE);
  }, [page]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Activity Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Global super-admin audit trail across organizations, API errors, and system configurations.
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
            Global Audit Events
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Latest platform-level events.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">Actor</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Event</th>
                <th className="px-5 py-3">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedEvents.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">
                    {item.timestamp}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-200">{item.actor}</td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {item.organization}
                  </td>
                  <td className="px-3 py-3.5 text-slate-800 dark:text-slate-200">{item.event}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge label={item.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={GLOBAL_AUDIT_EVENTS.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

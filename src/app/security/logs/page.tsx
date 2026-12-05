"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Shield } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { PaginationBar } from "@/components/ui/PaginationBar";

const PAGE_SIZE = 10;

export default function ActivityLogsPage() {
  const { securityLogs, selectedAgency } = useAdPilot();
  const [page, setPage] = useState(1);

  const paginatedLogs = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return securityLogs.slice(start, start + PAGE_SIZE);
  }, [securityLogs, page]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Security &amp; Activity Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Immutable audit log of logins, campaign edits, permission updates, and Meta sync events.
          </p>
        </div>

        <Link
          href="/security"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Shield className="h-3.5 w-3.5" />
          <span>Security Settings</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Workspace Audit Trail
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Chronological security and operational events.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">User</th>
                <th className="px-3 py-3">Event</th>
                <th className="px-3 py-3">Client / Scope</th>
                <th className="px-5 py-3">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    No security or activity logs recorded yet.
                  </td>
                </tr>
              ) : null}
              {paginatedLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">
                    {log.timestamp}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-200">{log.actor}</td>
                  <td className="px-3 py-3.5 text-slate-800 dark:text-slate-200">{log.event}</td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {log.scope ?? selectedAgency}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {log.ipAddress}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={securityLogs.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

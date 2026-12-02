"use client";

import React from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

export default function SecurityLogsPage() {
  const { securityLogs } = useAdPilot();

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Security Isolation: Meta OAuth tokens are encrypted server-side and never exposed in browser storage." />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Security &amp; Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Monitor agency access events, OAuth token status, and automated budget changes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Two-Factor Authentication (2FA) Enforced
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              All 5 agency members have verified authenticator apps.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Client Workspace Data Isolation
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Strict per-client ad account &amp; lead segmentation active.
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Workspace Security &amp; Audit Trail
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">Actor</th>
                <th className="px-3 py-3">Event</th>
                <th className="px-3 py-3">IP / Origin</th>
                <th className="px-5 py-3 text-right">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {securityLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 tabular-nums text-slate-500 dark:text-slate-400">
                    {log.timestamp}
                  </td>
                  <td className="px-3 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {log.actor}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{log.event}</td>
                  <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {log.ipAddress}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <StatusBadge label={log.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar total={securityLogs.length} />
      </div>
    </div>
  );
}

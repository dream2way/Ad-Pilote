"use client";

import React from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

export default function AutomationHistoryPage() {
  const { executionLogs, pendingApprovalsCount } = useAdPilot();

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Automation Execution History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Audit every rule trigger, approval decision, Meta API result, and error detail.
          </p>
        </div>

        <Link
          href="/automation/approvals"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          <span>Pending Approvals ({pendingApprovalsCount})</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Execution Logs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chronological record of automated and semi-automated actions.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Rule Name</th>
                <th className="px-3 py-3">Trigger Time</th>
                <th className="px-3 py-3">Target Campaign</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Approval Status</th>
                <th className="px-3 py-3">Execution Result</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {executionLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {log.ruleName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">
                    {log.triggerTime}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {log.targetCampaign}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{log.action}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={log.approvalStatus} />
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={log.executionResult} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar total={executionLogs.length} />
      </div>
    </div>
  );
}

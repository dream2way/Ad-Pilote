"use client";

import React from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

export default function PendingApprovalsPage() {
  const { pendingApprovals, pendingApprovalsCount, approvePendingAction, rejectPendingAction } =
    useAdPilot();

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Pending Automation Approvals
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review sensitive budget or status changes queued by Recommend-mode rules.
          </p>
        </div>

        <Link
          href="/automation/history"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <History className="h-3.5 w-3.5" />
          <span>Execution History</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Approval Queue ({pendingApprovalsCount})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Approve or reject proposed Meta Ads modifications.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Rule</th>
                <th className="px-3 py-3">Client &amp; Campaign</th>
                <th className="px-3 py-3">Proposed Action</th>
                <th className="px-3 py-3">AI Confidence</th>
                <th className="px-3 py-3">Requested At</th>
                <th className="px-5 py-3 text-right">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingApprovals.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {item.ruleName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {item.clientName}
                  </td>
                  <td className="px-3 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                    {item.proposedAction}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={`${item.aiConfidence}% Est.`} variant="peach" />
                  </td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">
                    {item.requestedAt}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {item.status === "Pending" ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => approvePendingAction(item.id)}
                          className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectPendingAction(item.id)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <StatusBadge label={item.status} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar total={pendingApprovals.length} />
      </div>
    </div>
  );
}

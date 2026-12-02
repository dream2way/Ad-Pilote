"use client";

import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

export default function AutomationRulesPage() {
  const { automationRules, pendingApprovalsCount, toggleRuleStatus } = useAdPilot();

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Automation Rules
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure triggers, conditions, AI checks, and automated Meta campaign actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/automation/overview"
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Engine Overview
          </Link>
          <Link
            href="/automation/approvals"
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Pending Approvals ({pendingApprovalsCount})
          </Link>
          <Link
            href="/automation/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Workflow</span>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Configured Rules
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Toggle rules active/paused or open in the visual Workflow Builder.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Rule Name</th>
                <th className="px-3 py-3">Client Scope</th>
                <th className="px-3 py-3">Trigger</th>
                <th className="px-3 py-3">Safety Mode</th>
                <th className="px-3 py-3">Executions</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {automationRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/automation/builder/${rule.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {rule.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {rule.clientScope}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{rule.trigger}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={rule.safetyMode} />
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {rule.executions}
                  </td>
                  <td className="px-3 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleRuleStatus(rule.id)}
                      title="Click to toggle status"
                    >
                      <StatusBadge label={rule.status} />
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/automation/builder/${rule.id}`}
                      className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Edit Nodes
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar total={automationRules.length} />
      </div>
    </div>
  );
}

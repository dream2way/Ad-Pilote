"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardCheck, Play, PlayCircle, Workflow } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";

export default function AutomationOverviewPage() {
  const { automationRules, executionLogs, pendingApprovalsCount, runAutomationEvaluation } =
    useAdPilot();

  const totalRulesDisplay = automationRules.length;
  const activeRulesDisplay = automationRules.filter((r) => r.status === "Active").length;
  const activePct = Math.round((activeRulesDisplay / Math.max(totalRulesDisplay, 1)) * 100);

  const successfulExecutionsDisplay = executionLogs.filter(
    (l) => l.executionResult === "Success"
  ).length;
  const successRateDisplay =
    executionLogs.length === 0
      ? "0.0%"
      : `${((successfulExecutionsDisplay / executionLogs.length) * 100).toFixed(1)}%`;

  const safetyModes = [
    {
      mode: "Observe" as const,
      activeRules: automationRules.filter((r) => r.safetyMode === "Observe" && r.status === "Active").length,
      behavior: "Monitors metrics and sends Slack/Email alerts only",
      guardrail: "Read-only",
    },
    {
      mode: "Recommend" as const,
      activeRules: automationRules.filter((r) => r.safetyMode === "Recommend" && r.status === "Active").length,
      behavior: "Generates AI analysis and requests human approval before Meta changes",
      guardrail: "Approval Required",
    },
    {
      mode: "Execute" as const,
      activeRules: automationRules.filter((r) => r.safetyMode === "Execute" && r.status === "Active").length,
      behavior: "Automatically pauses or adjusts budgets within ±15% daily cap",
      guardrail: "Max ₹10,000/day shift",
    },
  ];

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Automation Engine
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor automated Meta Ads guardrails, approval queues, and execution safety modes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => runAutomationEvaluation()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 text-xs font-semibold text-[#1456db] transition hover:bg-blue-100/70 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run Rules Now</span>
          </button>
          <Link
            href="/automation/approvals"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Pending Approvals ({pendingApprovalsCount})</span>
          </Link>
          <Link
            href={
              automationRules[0]
                ? `/automation/builder?id=${automationRules[0].id}`
                : "/automation/builder"
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Workflow className="h-3.5 w-3.5" />
            <span>Open Workflow Builder</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Automation Rules"
          value={String(totalRulesDisplay)}
          icon={<Workflow className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Rules"
          value={String(activeRulesDisplay)}
          badge={`${activePct}%`}
          badgeTone="green"
          icon={<PlayCircle className="h-4 w-4" />}
        />
        <KpiCard
          label="Successful Executions"
          value={String(successfulExecutionsDisplay)}
          valueColor="blue"
          badge={successRateDisplay}
          badgeTone="green"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Pending Approvals"
          value={String(pendingApprovalsCount)}
          badge={pendingApprovalsCount > 0 ? "Action needed" : "All clear"}
          badgeTone={pendingApprovalsCount > 0 ? "amber" : "green"}
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Safety Mode Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automation rules operate in Observe, Recommend, or Execute mode within strict spend
            guardrails.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Mode</th>
                <th className="px-3 py-3">Active Rules</th>
                <th className="px-3 py-3">Behavior</th>
                <th className="px-5 py-3 text-right">Spend Limit Guardrail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {safetyModes.map((row) => (
                <tr key={row.mode} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/automation?mode=${row.mode}`}
                      className="text-slate-900 hover:text-[#1456db] hover:underline dark:text-white dark:hover:text-blue-400"
                    >
                      {row.mode}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.activeRules}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{row.behavior}</td>
                  <td className="px-5 py-3.5 text-right font-medium text-slate-700 dark:text-slate-300">
                    {row.guardrail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar total={safetyModes.length} />
      </div>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ClipboardCheck, Search } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { AutomationExecutionLog } from "@/lib/types";

export default function AutomationHistoryPage() {
  const {
    executionLogs,
    automationRules,
    adAccounts,
    campaigns,
    filteredCampaigns,
    filteredAccounts,
    selectedClientId,
    selectedAccountId,
    pendingApprovalsCount,
  } = useAdPilot();

  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState<
    "All Results" | AutomationExecutionLog["executionResult"]
  >("All Results");

  const visibleLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const allowedTargets = new Set([
      ...filteredCampaigns.map((c) => c.name),
      ...filteredAccounts.map((a) => a.name),
    ]);

    return executionLogs.filter((log) => {
      if (
        (selectedClientId !== "all" || selectedAccountId !== "all") &&
        !allowedTargets.has(log.targetCampaign)
      ) {
        return false;
      }
      if (resultFilter !== "All Results" && log.executionResult !== resultFilter) return false;
      if (
        q &&
        !log.ruleName.toLowerCase().includes(q) &&
        !log.targetCampaign.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q) &&
        !log.details.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    executionLogs,
    filteredCampaigns,
    filteredAccounts,
    selectedClientId,
    selectedAccountId,
    resultFilter,
    search,
  ]);

  const getRuleHref = (ruleName: string) => {
    const matched = automationRules.find((r) => r.name === ruleName);
    return matched ? `/automation/builder?id=${matched.id}` : null;
  };

  const getTargetHref = (targetName: string) => {
    const matchedCampaign = campaigns.find((c) => c.name === targetName);
    if (matchedCampaign) return `/campaigns/detail?id=${matchedCampaign.id}`;
    const matchedAccount = adAccounts.find((a) => a.name === targetName);
    if (matchedAccount) return `/ad-accounts/detail?id=${matchedAccount.id}`;
    return null;
  };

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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Execution Logs
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chronological record of automated and semi-automated actions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search execution logs..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={resultFilter}
                onChange={(e) =>
                  setResultFilter(
                    e.target.value as "All Results" | AutomationExecutionLog["executionResult"]
                  )
                }
                aria-label="Filter by execution result"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All Results">All Results</option>
                <option value="Success">Success</option>
                <option value="Awaiting Approval">Awaiting Approval</option>
                <option value="Failed">Failed</option>
                <option value="Rejected">Rejected</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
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
              {visibleLogs.map((log) => {
                const ruleHref = getRuleHref(log.ruleName);
                const targetHref = getTargetHref(log.targetCampaign);

                return (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {ruleHref ? (
                        <Link
                          href={ruleHref}
                          className="text-[#1456db] hover:underline dark:text-blue-400"
                        >
                          {log.ruleName}
                        </Link>
                      ) : (
                        log.ruleName
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">
                      {log.triggerTime}
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                      {targetHref ? (
                        <Link
                          href={targetHref}
                          className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                        >
                          {log.targetCampaign}
                        </Link>
                      ) : (
                        log.targetCampaign
                      )}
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
                );
              })}
              {visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No execution logs match your current search or filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleLogs.length} />
      </div>
    </div>
  );
}

"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, Play, Plus, Search } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { SafetyMode } from "@/lib/types";

function AutomationRulesContent() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode");
  const validInitialMode: "All Modes" | SafetyMode =
    initialMode === "Observe" || initialMode === "Recommend" || initialMode === "Execute"
      ? initialMode
      : "All Modes";

  const {
    automationRules,
    clients,
    selectedClientId,
    pendingApprovalsCount,
    toggleRuleStatus,
    runAutomationEvaluation,
  } = useAdPilot();
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<"All Modes" | SafetyMode>(validInitialMode);

  const selectedClientName = useMemo(
    () => clients.find((c) => c.id === selectedClientId)?.name,
    [clients, selectedClientId]
  );

  const visibleRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return automationRules.filter((rule) => {
      if (
        selectedClientId !== "all" &&
        selectedClientName &&
        rule.clientScope !== "All Clients" &&
        rule.clientScope !== selectedClientName
      ) {
        return false;
      }
      if (modeFilter !== "All Modes" && rule.safetyMode !== modeFilter) return false;
      if (
        q &&
        !rule.name.toLowerCase().includes(q) &&
        !rule.clientScope.toLowerCase().includes(q) &&
        !rule.trigger.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [automationRules, selectedClientId, selectedClientName, modeFilter, search]);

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
          <button
            type="button"
            onClick={() => runAutomationEvaluation()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 text-xs font-semibold text-[#1456db] transition hover:bg-blue-100/70 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run Rules Now</span>
          </button>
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Configured Rules
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Toggle rules active/paused or open in the visual Workflow Builder.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search rules..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as "All Modes" | SafetyMode)}
                aria-label="Filter by safety mode"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All Modes">All Modes</option>
                <option value="Observe">Observe</option>
                <option value="Recommend">Recommend</option>
                <option value="Execute">Execute</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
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
              {visibleRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/automation/builder?id=${rule.id}`}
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
                      className="cursor-pointer transition hover:opacity-80"
                    >
                      <StatusBadge label={rule.status} />
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/automation/builder?id=${rule.id}`}
                      className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Edit Nodes
                    </Link>
                  </td>
                </tr>
              ))}
              {visibleRules.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No automation rules match your current filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleRules.length} />
      </div>
    </div>
  );
}

export default function AutomationRulesPage() {
  return (
    <Suspense fallback={null}>
      <AutomationRulesContent />
    </Suspense>
  );
}

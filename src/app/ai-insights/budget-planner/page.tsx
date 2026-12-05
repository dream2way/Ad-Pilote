"use client";

import React, { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { AIInsightsTabs } from "@/components/AIInsightsTabs";
import { cn, formatIndianNumber, formatINR } from "@/lib/format";

export default function AIBudgetPlannerPage() {
  const { clients, selectedClientId, applyBudgetAllocation } = useAdPilot();
  const [budgetInput, setBudgetInput] = useState("₹5,50,000");
  const [priority, setPriority] = useState("Maximize Qualified Leads");
  const [applied, setApplied] = useState(false);

  const numericBudget = Math.max(50000, Number(budgetInput.replace(/[^0-9]/g, "")) || 550000);

  const forecast = useMemo(() => {
    const multiplier =
      priority === "Maximize Qualified Leads"
        ? 1 / 302
        : priority === "Maximize Blended ROAS"
          ? 1 / 335
          : 1 / 318;
    const base = Math.round(numericBudget * multiplier);
    const min = Math.round(base * 0.955);
    const max = Math.round(base * 1.05);
    return { min, max };
  }, [numericBudget, priority]);

  const allocations = useMemo(() => {
    const weights =
      priority === "Maximize Qualified Leads"
        ? [0.46, 0.22, 0.2, 0.12]
        : priority === "Maximize Blended ROAS"
          ? [0.52, 0.16, 0.2, 0.12]
          : [0.4, 0.25, 0.22, 0.13];

    const list = clients.slice(0, 4).map((c, idx) => {
      const share = weights[idx] ?? 0.15;
      const allocated = Math.round(numericBudget * share);
      const estLeads = Math.round(allocated / Math.max(c.blendedCpl || 310, 200));
      return {
        clientId: c.id,
        client: c.name,
        sharePct: Math.round(share * 100),
        allocated,
        estLeads,
        roas: c.roas || 3.8,
      };
    });
    if (selectedClientId === "all") return list;
    return list.filter((row) => row.clientId === selectedClientId);
  }, [clients, numericBudget, priority, selectedClientId]);

  const handleApply = () => {
    applyBudgetAllocation(numericBudget, priority);
    setApplied(true);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Forecasting Simulation: Projected leads and ROAS are modeled estimates." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Budget Planner
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Simulate monthly Meta ad spend allocation across clients and forecast estimated lead
            volume.
          </p>
        </div>

        <button
          type="button"
          onClick={handleApply}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white transition",
            applied
              ? "bg-emerald-600 hover:bg-emerald-700"
              : "bg-[#1456db] hover:bg-[#1148b8]"
          )}
        >
          <Check className="h-3.5 w-3.5" />
          <span>{applied ? "Allocation Applied" : "Apply Allocation"}</span>
        </button>
      </div>

      <AIInsightsTabs active="budget-planner" />

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Monthly Portfolio Budget (₹)
          </label>
          <input
            value={budgetInput}
            onChange={(e) => {
              setBudgetInput(e.target.value);
              setApplied(false);
            }}
            onBlur={() => setBudgetInput(formatINR(numericBudget))}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Optimization Priority
          </label>
          <select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value);
              setApplied(false);
            }}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option>Maximize Qualified Leads</option>
            <option>Maximize Blended ROAS</option>
            <option>Balanced CPL Guardrail</option>
          </select>
        </div>

        <div className="flex flex-col justify-center">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Est. Monthly Leads (Model)
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#1456db] dark:text-blue-400">
            {allocations.length === 0
              ? "—"
              : `${formatIndianNumber(forecast.min)} – ${formatIndianNumber(forecast.max)}`}
          </div>
        </div>
      </div>

      {/* Modeled Client Allocation Breakdown */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recommended Client Spend Split
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Weighted toward highest ROAS &amp; lowest marginal CPL workspaces.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Client Workspace</th>
                <th className="px-3 py-3">Budget Share</th>
                <th className="px-3 py-3">Suggested Monthly Spend</th>
                <th className="px-3 py-3">Modeled Leads</th>
                <th className="px-5 py-3 text-right">Target ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {allocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    No client workspaces added yet. Create a client workspace to plan spend
                    allocations.
                  </td>
                </tr>
              ) : null}
              {allocations.map((row) => (
                <tr key={row.client} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {row.client}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">
                    {row.sharePct}%
                  </td>
                  <td className="px-3 py-3.5 font-semibold tabular-nums text-[#1456db] dark:text-blue-400">
                    {formatINR(row.allocated)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    ~{formatIndianNumber(row.estLeads)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {row.roas.toFixed(1)}x
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

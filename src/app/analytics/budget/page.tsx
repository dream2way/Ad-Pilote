"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { CreditCard, Info, TrendingUp, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatExactINR, formatINR, roundCurrency } from "@/lib/format";

export default function BudgetAnalyticsPage() {
  const { clients, filteredAccounts, selectedClientId, showToast } = useAdPilot();

  const visibleRows = useMemo(() => {
    const filteredClients =
      selectedClientId === "all"
        ? clients.filter((c) => !c.hidden)
        : clients.filter((c) => c.id === selectedClientId);
    return filteredClients.map((client) => {
      const clientAccounts = filteredAccounts.filter((a) => a.clientId === client.id);
      const monthlyCap = clientAccounts.reduce((sum, a) => sum + a.monthlySpendCap, 0);
      const spent30d = roundCurrency(
        client.totalSpend || clientAccounts.reduce((sum, a) => sum + a.spend30d, 0)
      );
      const pct = monthlyCap > 0 ? ((spent30d / monthlyCap) * 100).toFixed(1) : "0.0";
      return {
        clientId: client.id,
        client: client.name,
        monthlyCap,
        spent30d,
        pacingPct: `${pct}%`,
        dailyAvg: roundCurrency(spent30d / 30),
        status: monthlyCap > 0 && spent30d / monthlyCap < 0.5 ? "Under-paced" : "On Track",
      };
    });
  }, [clients, filteredAccounts, selectedClientId]);

  const monthlyCap = visibleRows.reduce((sum, r) => sum + r.monthlyCap, 0);
  const spendToDate = roundCurrency(visibleRows.reduce((sum, r) => sum + r.spent30d, 0));
  const pacingBadge =
    monthlyCap > 0 ? `${((spendToDate / monthlyCap) * 100).toFixed(1)}% paced` : "0.0% paced";
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const elapsedDays = Math.max(now.getDate(), 1);
  const projectedEom = roundCurrency(spendToDate * (daysInMonth / elapsedDays));
  const underPacedCount = visibleRows.filter((r) => r.status === "Under-paced").length;

  const handleExport = () => {
    downloadCSV(
      "adpilote-budget-analytics.csv",
      ["Client", "Monthly Cap", "Spent (30d)", "Pacing %", "Daily Avg.", "Status"],
      visibleRows.map((r) => [
        r.client,
        r.monthlyCap,
        r.spent30d,
        r.pacingPct,
        r.dailyAvg,
        r.status,
      ])
    );
    showToast("CSV exported", "Downloaded adpilote-budget-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Budget Analytics"
        subtitle="Track daily pacing, monthly spend caps, and marginal ROAS efficiency."
        activeTab="budget"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Monthly Cap"
          value={formatINR(monthlyCap)}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <KpiCard
          label="Spend to Date"
          value={formatExactINR(spendToDate)}
          valueColor="blue"
          badge={pacingBadge}
          badgeTone="green"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="Projected EOM"
          value={formatExactINR(projectedEom)}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <KpiCard
          label="Under-paced Accounts"
          value={String(underPacedCount)}
          icon={<Info className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Budget Analytics Trend"
        primary={{
          label: "Ad Spend (₹)",
          color: "#0f4c81",
          getValue: (d) => d.spend,
          formatValue: (v) => formatExactINR(v),
        }}
        secondary={{
          label: "CPL (₹)",
          color: "#0ea5e9",
          getValue: (d) => d.cpl,
          formatValue: (v) => formatExactINR(v),
        }}
      />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Client Budget Pacing
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Client</th>
                <th className="px-3 py-3">Monthly Cap</th>
                <th className="px-3 py-3">Spent (30d)</th>
                <th className="px-3 py-3">Pacing %</th>
                <th className="px-3 py-3">Daily Avg.</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleRows.map((row) => (
                <tr key={row.clientId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/clients/detail?id=${row.clientId}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {row.client}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatINR(row.monthlyCap)}
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(row.spent30d)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.pacingPct}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatExactINR(row.dailyAvg)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <StatusBadge
                      label={row.status}
                      variant={row.status === "Under-paced" ? "amber" : "green"}
                    />
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No client budget pacing records match the active topbar filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={visibleRows.length} />
      </div>
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { BarChart3, Megaphone, MousePointerClick, TrendingDown } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatINR } from "@/lib/format";

export default function CampaignAnalyticsPage() {
  const { filteredCampaigns, selectedClientId, selectedAccountId, showToast } = useAdPilot();
  const rows = filteredCampaigns.slice(0, 2);

  const isDefault = selectedClientId === "all" && selectedAccountId === "all";
  const activeCount = isDefault
    ? 11
    : filteredCampaigns.filter((c) => c.status === "Active").length;
  const avgCpm = isDefault
    ? "₹388.50"
    : rows.length > 0
      ? formatINR(rows.reduce((sum, c) => sum + c.cpm, 0) / rows.length, 2)
      : "₹0.00";
  const avgCpc = isDefault
    ? "₹14.01"
    : rows.length > 0
      ? formatINR(rows.reduce((sum, c) => sum + c.cpc, 0) / rows.length, 2)
      : "₹0.00";
  const topRoas = isDefault
    ? "4.6x"
    : rows.length > 0
      ? `${Math.max(...rows.map((c) => c.roas)).toFixed(1)}x`
      : "0.0x";

  const handleExport = () => {
    downloadCSV(
      "adpilote-campaign-analytics.csv",
      ["Campaign", "Objective", "Spend", "Frequency", "CPM", "CPC", "CTR", "ROAS"],
      rows.map((c) => [
        c.name,
        c.objective,
        c.spent,
        c.frequency,
        c.cpm,
        c.cpc,
        `${c.ctr}%`,
        `${c.roas}x`,
      ])
    );
    showToast("CSV exported", "Downloaded adpilote-campaign-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Campaign Analytics"
        subtitle="Compare campaign efficiency, frequency, CPM, and return on ad spend."
        activeTab="campaigns"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active Campaigns"
          value={String(activeCount)}
          icon={<Megaphone className="h-4 w-4" />}
        />
        <KpiCard
          label="Avg. CPM"
          value={avgCpm}
          badge="-3.2%"
          badgeTone="green"
          icon={<TrendingDown className="h-4 w-4" />}
        />
        <KpiCard
          label="Avg. CPC"
          value={avgCpc}
          badge="+2.1%"
          badgeTone="amber"
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Top ROAS"
          value={topRoas}
          valueColor="blue"
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Campaign Analytics Trend (Sample)"
        primary={{
          label: "ROAS",
          color: "#0f4c81",
          getValue: (d) => d.roas,
          formatValue: (v) => `${v.toFixed(1)}x`,
        }}
        secondary={{
          label: "CPL (₹)",
          color: "#0ea5e9",
          getValue: (d) => d.cpl,
          formatValue: (v) => formatINR(v),
        }}
      />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Campaign Efficiency Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Campaign</th>
                <th className="px-3 py-3">Objective</th>
                <th className="px-3 py-3">Spend</th>
                <th className="px-3 py-3">Frequency</th>
                <th className="px-3 py-3">CPM</th>
                <th className="px-3 py-3">CPC</th>
                <th className="px-3 py-3">CTR</th>
                <th className="px-5 py-3 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {c.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{c.objective}</td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatINR(c.spent)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {c.frequency.toFixed(1)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatINR(c.cpm)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatINR(c.cpc, 2)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {c.ctr.toFixed(2)}%
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {c.roas.toFixed(1)}x
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500">
                    No campaign metrics match the active topbar filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={rows.length} />
      </div>
    </div>
  );
}

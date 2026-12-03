"use client";

import React from "react";
import Link from "next/link";
import { Coins, Layers, Repeat, Smartphone } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

export default function AdSetAnalyticsPage() {
  const { filteredAdSets, selectedClientId, selectedAccountId, showToast } = useAdPilot();
  const rows = filteredAdSets.slice(0, 2);

  const isDefault = selectedClientId === "all" && selectedAccountId === "all";
  const activeCount = isDefault
    ? 24
    : filteredAdSets.filter((s) => s.status === "Active").length;
  const bestCpl = isDefault
    ? "₹234"
    : rows.length > 0
      ? formatINR(Math.min(...rows.map((s) => s.cpl || 234)))
      : "—";

  const handleExport = () => {
    downloadCSV(
      "adpilote-adset-analytics.csv",
      ["Ad Set", "Placement", "Reach", "Impressions", "Clicks", "Leads", "CPL"],
      rows.map((s) => [s.name, s.placement, s.reach, s.impressions, s.clicks, s.results, s.cpl])
    );
    showToast("CSV exported", "Downloaded adpilote-adset-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Ad Set Analytics"
        subtitle="Evaluate audience segments, placement splits, and optimization goal delivery."
        activeTab="ad-sets"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active Ad Sets"
          value={String(activeCount)}
          icon={<Layers className="h-4 w-4" />}
        />
        <KpiCard
          label="Top Placement"
          value="IG Reels"
          valueColor="blue"
          badge="3.31% CTR"
          badgeTone="green"
          icon={<Smartphone className="h-4 w-4" />}
        />
        <KpiCard
          label="Avg. Frequency"
          value="2.4"
          icon={<Repeat className="h-4 w-4" />}
        />
        <KpiCard
          label="Best CPL"
          value={bestCpl}
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Ad Set Analytics Trend (Sample)"
        primary={{
          label: "Impressions",
          color: "#0f4c81",
          getValue: (d) => d.impressions,
          formatValue: (v) => formatIndianNumber(v),
        }}
        secondary={{
          label: "Reach",
          color: "#0ea5e9",
          getValue: (d) => d.reach,
          formatValue: (v) => formatIndianNumber(v),
        }}
      />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Ad Set Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Ad Set</th>
                <th className="px-3 py-3">Placement</th>
                <th className="px-3 py-3">Reach</th>
                <th className="px-3 py-3">Impressions</th>
                <th className="px-3 py-3">Clicks</th>
                <th className="px-3 py-3">Leads</th>
                <th className="px-5 py-3 text-right">CPL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/ad-sets/${s.id}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {s.placement === "IG Reels" ? "Instagram Reels" : s.placement}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(s.reach)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(s.impressions)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(s.clicks)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {s.results}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatINR(s.cpl)}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No ad set metrics match the active topbar filter.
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

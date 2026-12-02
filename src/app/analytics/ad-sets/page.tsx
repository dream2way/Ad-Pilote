"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeftRight, Download } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { TrendChart } from "@/components/ui/TrendChart";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { PERFORMANCE_TREND_30D } from "@/lib/seed-data";
import { downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

export default function AdSetAnalyticsPage() {
  const { adSets, showToast } = useAdPilot();
  const rows = adSets.slice(0, 2);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ad Set Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Evaluate audience segments, placement splits, and optimization goal delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => showToast("Period comparison enabled")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Compare Period</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadCSV(
                "adpilote-adset-analytics.csv",
                ["Ad Set", "Placement", "Reach", "Impressions", "Clicks", "Leads", "CPL"],
                rows.map((s) => [s.name, s.placement, s.reach, s.impressions, s.clicks, s.results, s.cpl])
              );
              showToast("CSV exported", "Downloaded adpilote-adset-analytics.csv");
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <Link
          href="/analytics"
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Account Overview
        </Link>
        <Link
          href="/analytics/campaigns"
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Campaign Analytics
        </Link>
        <Link
          href="/analytics/ad-sets"
          className="rounded-lg bg-[#eef4ff] px-3 py-1.5 text-xs font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400"
        >
          Ad Set Analytics
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active Ad Sets" value="24" />
        <KpiCard
          label="Top Placement"
          value="IG Reels"
          valueColor="blue"
          badge="3.31% CTR"
          badgeTone="green"
        />
        <KpiCard label="Avg. Frequency" value="2.4" />
        <KpiCard label="Best CPL" value="₹234" />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Ad Set Analytics Trend (Sample)
          </h2>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
            30-Day Window
          </span>
        </div>
        <TrendChart
          data={PERFORMANCE_TREND_30D}
          showAxes={false}
          height={180}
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
      </div>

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
                    {s.name}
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
            </tbody>
          </table>
        </div>
        <PaginationBar total={rows.length} />
      </div>
    </div>
  );
}

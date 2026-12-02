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
import { downloadCSV, formatINR } from "@/lib/format";

export default function CampaignAnalyticsPage() {
  const { campaigns, showToast } = useAdPilot();
  const rows = campaigns.slice(0, 2);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Campaign Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Compare campaign efficiency, frequency, CPM, and return on ad spend.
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
                "adpilote-campaign-analytics.csv",
                ["Campaign", "Objective", "Spend", "Frequency", "CPM", "CPC", "CTR", "ROAS"],
                rows.map((c) => [c.name, c.objective, c.spent, c.frequency, c.cpm, c.cpc, `${c.ctr}%`, `${c.roas}x`])
              );
              showToast("CSV exported", "Downloaded adpilote-campaign-analytics.csv");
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
          className="rounded-lg bg-[#eef4ff] px-3 py-1.5 text-xs font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400"
        >
          Campaign Analytics
        </Link>
        <Link
          href="/analytics/ad-sets"
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Ad Set Analytics
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active Campaigns" value="11" />
        <KpiCard label="Avg. CPM" value="₹388.50" badge="-3.2%" badgeTone="green" />
        <KpiCard label="Avg. CPC" value="₹14.01" badge="+2.1%" badgeTone="amber" />
        <KpiCard label="Top ROAS" value="4.6x" valueColor="blue" />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Campaign Analytics Trend (Sample)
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
      </div>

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
                    {c.name}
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
            </tbody>
          </table>
        </div>
        <PaginationBar total={rows.length} />
      </div>
    </div>
  );
}

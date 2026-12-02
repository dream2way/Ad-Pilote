"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, BarChart3, Download, Eye, MousePointerClick, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { TrendChart } from "@/components/ui/TrendChart";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { PERFORMANCE_TREND_30D } from "@/lib/seed-data";
import { downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

export default function AnalyticsOverviewPage() {
  const { showToast } = useAdPilot();
  const [compareMode, setCompareMode] = useState(false);

  const accountRows = [
    {
      account: "SKV Primary",
      client: "SKV Mattress",
      spend: 185400,
      impressions: 498200,
      clicks: 15420,
      ctr: "3.09%",
      leads: 642,
      cpl: 289,
      roas: "4.6x",
      roasColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      account: "ABC Retail",
      client: "ABC Electronics",
      spend: 116300,
      impressions: 318400,
      clicks: 6420,
      ctr: "2.02%",
      leads: 282,
      cpl: 412,
      roas: "2.4x",
      roasColor: "text-amber-600 dark:text-amber-400",
    },
    {
      account: "XYZ Studio",
      client: "XYZ Fitness",
      spend: 98400,
      impressions: 284200,
      clicks: 8110,
      ctr: "2.85%",
      leads: 316,
      cpl: 311,
      roas: "3.7x",
      roasColor: "text-[#1456db] dark:text-blue-400",
    },
  ];

  const handleExport = () => {
    downloadCSV(
      "adpilote-analytics-overview.csv",
      ["Ad Account", "Client", "Spend", "Impressions", "Clicks", "CTR", "Leads", "CPL", "ROAS"],
      accountRows.map((r) => [
        r.account,
        r.client,
        r.spend,
        r.impressions,
        r.clicks,
        r.ctr,
        r.leads,
        r.cpl,
        r.roas,
      ])
    );
    showToast("CSV exported", "Downloaded adpilote-analytics-overview.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analytics Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Cross-account Meta performance trends across spend, impressions, leads, and ROAS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCompareMode((v) => !v);
              showToast(compareMode ? "Comparison disabled" : "Comparing vs previous 30 days");
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Compare Period</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <Link
          href="/analytics"
          className="rounded-lg bg-[#eef4ff] px-3 py-1.5 text-xs font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400"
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
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Ad Set Analytics
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Spend"
          value="₹4,85,200"
          valueColor="blue"
          badge="+12.4%"
          badgeTone="green"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="Impressions"
          value="12,48,900"
          badge="+9.8%"
          badgeTone="green"
          icon={<Eye className="h-4 w-4" />}
        />
        <KpiCard
          label="Blended CTR"
          value="2.77%"
          badge="+0.11%"
          badgeTone="green"
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Blended ROAS"
          value="4.2x"
          badge="+0.4x"
          badgeTone="green"
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Analytics Overview Trend (Sample)
          </h2>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
            {compareMode ? "30-Day vs Prev." : "30-Day Window"}
          </span>
        </div>

        <TrendChart
          data={PERFORMANCE_TREND_30D}
          showAxes={false}
          height={180}
          primary={{
            label: "Ad Spend (₹)",
            color: "#0f4c81",
            getValue: (d) => d.spend,
            formatValue: (v) => formatINR(v),
          }}
          secondary={{
            label: "Leads",
            color: "#0ea5e9",
            getValue: (d) => d.leads,
            formatValue: (v) => `${v} leads`,
          }}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Account-Level Breakdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Ad Account</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Spend</th>
                <th className="px-3 py-3">Impressions</th>
                <th className="px-3 py-3">Clicks</th>
                <th className="px-3 py-3">CTR</th>
                <th className="px-3 py-3">Leads</th>
                <th className="px-3 py-3">CPL</th>
                <th className="px-5 py-3 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {accountRows.map((row) => (
                <tr key={row.account} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {row.account}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{row.client}</td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatINR(row.spend)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(row.impressions)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(row.clicks)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.ctr}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.leads}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatINR(row.cpl)}
                  </td>
                  <td className={`px-5 py-3.5 text-right font-semibold tabular-nums ${row.roasColor}`}>
                    {row.roas}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar total={accountRows.length} />
      </div>
    </div>
  );
}

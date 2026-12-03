"use client";

import React from "react";
import Link from "next/link";
import { Coins, Image as ImageIcon, MousePointerClick, PlayCircle } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

export default function AdAnalyticsPage() {
  const { filteredAds, selectedClientId, selectedAccountId, showToast } = useAdPilot();
  const rows = filteredAds.slice(0, 2);

  const isDefault = selectedClientId === "all" && selectedAccountId === "all";
  const activeAdsCount = isDefault
    ? 42
    : filteredAds.filter((a) => a.status === "Active").length;
  const topCtr = isDefault
    ? "3.31%"
    : rows.length > 0
      ? `${Math.max(...rows.map((a) => a.ctr)).toFixed(2)}%`
      : "0.00%";

  const handleExport = () => {
    downloadCSV(
      "adpilote-ad-analytics.csv",
      ["Ad Name", "Format", "Impressions", "Link Clicks", "CTR", "Spend", "Results", "CPR"],
      rows.map((ad) => {
        const resultsCount = ad.id === "ad-2" ? 184 : ad.leads;
        const resultsText = ad.id === "ad-2" ? "184 Sales" : `${ad.leads} Leads`;
        const cpr = resultsCount > 0 ? Math.round(ad.spent / resultsCount) : 0;
        return [
          ad.name,
          ad.format,
          ad.impressions,
          ad.clicks,
          `${ad.ctr.toFixed(2)}%`,
          ad.spent,
          resultsText,
          cpr,
        ];
      })
    );
    showToast("CSV exported", "Downloaded adpilote-ad-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Ad Analytics"
        subtitle="Track creative-level thumbstop rate, link clicks, CTR, and conversion cost."
        activeTab="ads"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active Ads"
          value={String(activeAdsCount)}
          icon={<ImageIcon className="h-4 w-4" />}
        />
        <KpiCard
          label="Top Ad CTR"
          value={topCtr}
          valueColor="blue"
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Avg. Video Watch"
          value="41%"
          icon={<PlayCircle className="h-4 w-4" />}
        />
        <KpiCard
          label="Best Ad CPL"
          value="₹206"
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Ad Analytics Trend (Sample)"
        primary={{
          label: "Link Clicks",
          color: "#0f4c81",
          getValue: (d) => Math.round(d.impressions * 0.031),
          formatValue: (v) => formatIndianNumber(v),
        }}
        secondary={{
          label: "Leads",
          color: "#0ea5e9",
          getValue: (d) => d.leads,
          formatValue: (v) => `${v} leads`,
        }}
      />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Individual Ad Performance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Ad Name</th>
                <th className="px-3 py-3">Format</th>
                <th className="px-3 py-3">Impressions</th>
                <th className="px-3 py-3">Link Clicks</th>
                <th className="px-3 py-3">CTR</th>
                <th className="px-3 py-3">Spend</th>
                <th className="px-3 py-3">Results</th>
                <th className="px-5 py-3 text-right">CPR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((ad) => {
                const resultsCount = ad.id === "ad-2" ? 184 : ad.leads;
                const resultsLabel = ad.id === "ad-2" ? "184 Sales" : `${ad.leads} Leads`;
                const cpr = ad.id === "ad-2" ? 424 : resultsCount > 0 ? Math.round(ad.spent / resultsCount) : 0;

                return (
                  <tr key={ad.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      <Link
                        href={`/ads/${ad.id}`}
                        className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                      >
                        {ad.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{ad.format}</td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {formatIndianNumber(ad.impressions)}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {formatIndianNumber(ad.clicks)}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {ad.ctr.toFixed(2)}%
                    </td>
                    <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                      {formatINR(ad.spent)}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {resultsLabel}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {cpr > 0 ? formatINR(cpr) : "—"}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500">
                    No ad creative metrics match the active topbar filter.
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

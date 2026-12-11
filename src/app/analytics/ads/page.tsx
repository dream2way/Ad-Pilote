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
import { calculateCpl, downloadCSV, formatExactINR, formatIndianNumber } from "@/lib/format";

export default function AdAnalyticsPage() {
  const { filteredAds, showToast } = useAdPilot();
  const rows = filteredAds;

  const activeAdsCount = filteredAds.filter((a) => a.status === "Active").length;
  const topCtr =
    rows.length > 0 ? `${Math.max(...rows.map((a) => a.ctr)).toFixed(2)}%` : "0.00%";
  const positiveCpls = rows
    .map((ad) => calculateCpl(ad.spent, ad.leads))
    .filter((v) => v > 0);
  const bestAdCpl = positiveCpls.length > 0 ? formatExactINR(Math.min(...positiveCpls)) : "—";
  const thumbstopRows = rows.filter((a) => a.thumbstopRate > 0);
  const avgThumbstop =
    thumbstopRows.length > 0
      ? `${(thumbstopRows.reduce((s, a) => s + a.thumbstopRate, 0) / thumbstopRows.length).toFixed(1)}%`
      : "—";
  const totalImpressions = rows.reduce((s, a) => s + a.impressions, 0);
  const totalClicks = rows.reduce((s, a) => s + a.clicks, 0);
  const blendedCtrRatio = totalImpressions > 0 ? totalClicks / totalImpressions : 0;

  const handleExport = () => {
    downloadCSV(
      "adpilote-ad-analytics.csv",
      ["Ad Name", "Format", "Impressions", "Link Clicks", "CTR", "Spend", "Results", "CPR"],
      rows.map((ad) => {
        const cpr = calculateCpl(ad.spent, ad.leads);
        return [
          ad.name,
          ad.format,
          ad.impressions,
          ad.clicks,
          `${ad.ctr.toFixed(2)}%`,
          ad.spent,
          `${ad.leads} Leads`,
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
          label="Avg. Thumbstop"
          value={avgThumbstop}
          icon={<PlayCircle className="h-4 w-4" />}
        />
        <KpiCard
          label="Best Ad CPL"
          value={bestAdCpl}
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Ad Analytics Trend"
        primary={{
          label: "Est. Link Clicks",
          color: "#0f4c81",
          getValue: (d) => Math.round(d.impressions * blendedCtrRatio),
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
                const resultsLabel = `${ad.leads} Leads`;
                const cpr = calculateCpl(ad.spent, ad.leads);

                return (
                  <tr key={ad.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      <Link
                        href={`/ads/detail?id=${ad.id}`}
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
                      {formatExactINR(ad.spent)}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {resultsLabel}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {cpr > 0 ? formatExactINR(cpr) : "—"}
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

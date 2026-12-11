"use client";

import React, { useMemo } from "react";
import { AlertTriangle, Image as ImageIcon, LayoutGrid, Video } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatExactINR, roundCurrency } from "@/lib/format";

export default function CreativeAnalyticsPage() {
  const { filteredAds, filteredCampaigns, showToast } = useAdPilot();

  const { rows, videoRoas, carouselCtr, staticCpl, fatiguedCount } = useMemo(() => {
    const campaignRoasMap = new Map(filteredCampaigns.map((c) => [c.id, c.roas]));
    const totalSpend = filteredAds.reduce((sum, a) => sum + a.spent, 0);
    const formats: Array<"Reel Video" | "Carousel" | "Single Image"> = [
      "Reel Video",
      "Carousel",
      "Single Image",
    ];

    const computedRows = formats
      .map((format) => {
        const items = filteredAds.filter((a) => a.format === format);
        if (items.length === 0) return null;
        const spend = items.reduce((sum, a) => sum + a.spent, 0);
        const impressions = items.reduce((sum, a) => sum + a.impressions, 0);
        const clicks = items.reduce((sum, a) => sum + a.clicks, 0);
        const leads = items.reduce((sum, a) => sum + a.leads, 0);
        const avgCtrNum =
          impressions > 0
            ? (clicks / impressions) * 100
            : items.reduce((sum, a) => sum + a.ctr, 0) / items.length;
        const avgCplNum = leads > 0 ? roundCurrency(spend / leads) : 0;
        const roasWeightedSpend = items.reduce((sum, a) => {
          const roas = campaignRoasMap.get(a.campaignId) ?? 0;
          return roas > 0 ? sum + a.spent : sum;
        }, 0);
        const roasNumerator = items.reduce((sum, a) => {
          const roas = campaignRoasMap.get(a.campaignId) ?? 0;
          return roas > 0 ? sum + a.spent * roas : sum;
        }, 0);
        const roasNum = roasWeightedSpend > 0 ? roasNumerator / roasWeightedSpend : 0;

        return {
          format,
          activeAssets: items.filter((a) => a.status === "Active").length,
          spendShare: totalSpend > 0 ? `${((spend / totalSpend) * 100).toFixed(1)}%` : "0.0%",
          avgCtr: `${avgCtrNum.toFixed(2)}%`,
          avgCtrNum,
          avgCpl: avgCplNum,
          roas: roasNum > 0 ? `${roasNum.toFixed(1)}x` : "—",
          roasNum,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    const videoRow = computedRows.find((r) => r.format === "Reel Video");
    const carouselRow = computedRows.find((r) => r.format === "Carousel");
    const staticRow = computedRows.find((r) => r.format === "Single Image");
    const fatigued = filteredCampaigns.filter((c) => c.frequency >= 3).length;

    return {
      rows: computedRows,
      videoRoas: videoRow ? videoRow.roas : "0.0x",
      carouselCtr: carouselRow ? carouselRow.avgCtr : "0.00%",
      staticCpl: staticRow && staticRow.avgCpl > 0 ? formatExactINR(staticRow.avgCpl) : "—",
      fatiguedCount: fatigued,
    };
  }, [filteredAds, filteredCampaigns]);

  const handleExport = () => {
    downloadCSV(
      "adpilote-creative-analytics.csv",
      ["Format", "Active Assets", "Spend Share", "Avg. CTR", "Avg. CPL", "ROAS"],
      rows.map((r) => [
        r.format,
        r.activeAssets,
        r.spendShare,
        r.avgCtr,
        r.avgCpl,
        r.roas,
      ])
    );
    showToast("CSV exported", "Downloaded adpilote-creative-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Creative Analytics"
        subtitle="Compare video reels, static images, and carousels to detect creative fatigue early."
        activeTab="creatives"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Video ROAS"
          value={videoRoas}
          valueColor="blue"
          icon={<Video className="h-4 w-4" />}
        />
        <KpiCard
          label="Carousel CTR"
          value={carouselCtr}
          icon={<LayoutGrid className="h-4 w-4" />}
        />
        <KpiCard
          label="Static Image CPL"
          value={staticCpl}
          icon={<ImageIcon className="h-4 w-4" />}
        />
        <KpiCard
          label="Fatigued Campaigns"
          value={String(fatiguedCount)}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Creative Analytics Trend"
        primary={{
          label: "ROAS",
          color: "#0f4c81",
          getValue: (d) => d.roas,
          formatValue: (v) => `${v.toFixed(1)}x`,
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
            Creative Format Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Format</th>
                <th className="px-3 py-3">Active Assets</th>
                <th className="px-3 py-3">Spend Share</th>
                <th className="px-3 py-3">Avg. CTR</th>
                <th className="px-3 py-3">Avg. CPL</th>
                <th className="px-5 py-3 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => (
                <tr key={row.format} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {row.format}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.activeAssets}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.spendShare}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.avgCtr}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.avgCpl ? formatExactINR(row.avgCpl) : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {row.roas}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No creative format performance data available yet.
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

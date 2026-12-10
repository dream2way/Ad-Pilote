"use client";

import React from "react";
import { AlertTriangle, Image as ImageIcon, LayoutGrid, Video } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatExactINR } from "@/lib/format";

const CREATIVE_FORMATS: Array<{
  format: string;
  activeAssets: number;
  spendShare: string;
  avgCtr: string;
  avgCpl: number;
  roas: string;
}> = [];

export default function CreativeAnalyticsPage() {
  const { showToast } = useAdPilot();

  const handleExport = () => {
    downloadCSV(
      "adpilote-creative-analytics.csv",
      ["Format", "Active Assets", "Spend Share", "Avg. CTR", "Avg. CPL", "ROAS"],
      CREATIVE_FORMATS.map((r) => [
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
          value="0.0x"
          valueColor="blue"
          icon={<Video className="h-4 w-4" />}
        />
        <KpiCard
          label="Carousel CTR"
          value="0.00%"
          icon={<LayoutGrid className="h-4 w-4" />}
        />
        <KpiCard
          label="Static Image CPL"
          value="₹0"
          icon={<ImageIcon className="h-4 w-4" />}
        />
        <KpiCard
          label="Fatigued Creatives"
          value="0"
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
              {CREATIVE_FORMATS.map((row) => (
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
              {CREATIVE_FORMATS.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No creative format performance data available yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={CREATIVE_FORMATS.length} />
      </div>
    </div>
  );
}

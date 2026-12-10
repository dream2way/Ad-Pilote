"use client";

import React from "react";
import { MapPin, PieChart, Smartphone, Users } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatExactINR, formatIndianNumber } from "@/lib/format";

const AUDIENCE_SEGMENTS: Array<{
  segment: string;
  reach: number;
  spend: number;
  leads: number;
  cpl: number;
  conversionRate: string;
}> = [];

export default function AudienceAnalyticsPage() {
  const { showToast } = useAdPilot();

  const handleExport = () => {
    downloadCSV(
      "adpilote-audience-analytics.csv",
      ["Segment", "Reach", "Spend", "Leads", "CPL", "Conversion Rate"],
      AUDIENCE_SEGMENTS.map((r) => [
        r.segment,
        r.reach,
        r.spend,
        r.leads,
        r.cpl,
        r.conversionRate,
      ])
    );
    showToast("CSV exported", "Downloaded adpilote-audience-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Audience Analytics"
        subtitle="Demographic, geographic, and device breakdown across Meta placements."
        activeTab="audience"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Top Age Group"
          value="—"
          valueColor="blue"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Top City"
          value="—"
          icon={<MapPin className="h-4 w-4" />}
        />
        <KpiCard
          label="Mobile Share"
          value="0.0%"
          icon={<Smartphone className="h-4 w-4" />}
        />
        <KpiCard
          label="IG vs FB Split"
          value="0% / 0%"
          icon={<PieChart className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Audience Analytics Trend"
        primary={{
          label: "Reach",
          color: "#0f4c81",
          getValue: (d) => d.reach,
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
            Demographic &amp; City Performance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Segment</th>
                <th className="px-3 py-3">Reach</th>
                <th className="px-3 py-3">Spend</th>
                <th className="px-3 py-3">Leads</th>
                <th className="px-3 py-3">CPL</th>
                <th className="px-5 py-3 text-right">Conversion Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {AUDIENCE_SEGMENTS.map((row) => (
                <tr key={row.segment} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {row.segment}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(row.reach)}
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(row.spend)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.leads}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.cpl ? formatExactINR(row.cpl) : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {row.conversionRate}
                  </td>
                </tr>
              ))}
              {AUDIENCE_SEGMENTS.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No demographic or city breakdown available yet. Connect a Meta ad account to
                    sync audience insights.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={AUDIENCE_SEGMENTS.length} />
      </div>
    </div>
  );
}

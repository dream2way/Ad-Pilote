"use client";

import React from "react";
import { MapPin, PieChart, Smartphone, Users } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

const AUDIENCE_SEGMENTS = [
  {
    segment: "Age 25–34 · Tier-1 Cities",
    reach: 342000,
    spend: 194000,
    leads: 684,
    cpl: 283,
    conversionRate: "2.14%",
  },
  {
    segment: "Age 35–44 · Tier-1 Cities",
    reach: 268000,
    spend: 152000,
    leads: 492,
    cpl: 309,
    conversionRate: "1.88%",
  },
];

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
          value="25 – 34"
          valueColor="blue"
          badge="44% of leads"
          badgeTone="green"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Top City"
          value="Mumbai"
          badge="₹228 CPL"
          badgeTone="green"
          icon={<MapPin className="h-4 w-4" />}
        />
        <KpiCard
          label="Mobile Share"
          value="94.2%"
          icon={<Smartphone className="h-4 w-4" />}
        />
        <KpiCard
          label="IG vs FB Split"
          value="58% / 42%"
          icon={<PieChart className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Audience Analytics Trend (Sample)"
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
                    {formatINR(row.spend)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.leads}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatINR(row.cpl)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {row.conversionRate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar total={AUDIENCE_SEGMENTS.length} />
      </div>
    </div>
  );
}

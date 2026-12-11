"use client";

import React, { useMemo } from "react";
import { MapPin, PieChart, Smartphone, Users } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatExactINR, formatIndianNumber, roundCurrency } from "@/lib/format";

export default function AudienceAnalyticsPage() {
  const { filteredAdSets, showToast } = useAdPilot();

  const segments = useMemo(() => {
    const grouped = new Map<
      string,
      { segment: string; reach: number; spend: number; leads: number; clicks: number }
    >();
    for (const adSet of filteredAdSets) {
      const label = `${adSet.ageRange || "All Ages"} · ${adSet.locations || "All Locations"}`;
      const existing = grouped.get(label) ?? {
        segment: label,
        reach: 0,
        spend: 0,
        leads: 0,
        clicks: 0,
      };
      existing.reach += adSet.reach;
      existing.spend += adSet.spent;
      existing.leads += adSet.results;
      existing.clicks += adSet.clicks;
      grouped.set(label, existing);
    }
    return Array.from(grouped.values())
      .map((item) => ({
        segment: item.segment,
        reach: item.reach,
        spend: roundCurrency(item.spend),
        leads: item.leads,
        cpl: item.leads > 0 ? roundCurrency(item.spend / item.leads) : 0,
        conversionRate:
          item.clicks > 0 ? `${((item.leads / item.clicks) * 100).toFixed(1)}%` : "0.0%",
      }))
      .sort((a, b) => b.leads - a.leads || b.spend - a.spend);
  }, [filteredAdSets]);

  const { topAgeGroup, topCity, advantageShare, igFbSplit } = useMemo(() => {
    const ageSpend = new Map<string, number>();
    const citySpend = new Map<string, number>();
    let totalReach = 0;
    let mobileOrFeedReach = 0;
    let igSpend = 0;
    let fbSpend = 0;

    for (const adSet of filteredAdSets) {
      if (adSet.ageRange) {
        ageSpend.set(adSet.ageRange, (ageSpend.get(adSet.ageRange) ?? 0) + adSet.spent);
      }
      if (adSet.locations) {
        citySpend.set(adSet.locations, (citySpend.get(adSet.locations) ?? 0) + adSet.spent);
      }
      totalReach += adSet.reach;
      const placementLower = (adSet.placement ?? "").toLowerCase();
      if (
        placementLower.includes("reels") ||
        placementLower.includes("stories") ||
        placementLower.includes("instagram") ||
        placementLower.includes("advantage")
      ) {
        mobileOrFeedReach += adSet.reach;
      }
      const hasIg = placementLower.includes("instagram") || placementLower.includes("reels");
      const hasFb = placementLower.includes("facebook") || placementLower.includes("feed");
      if (hasIg && hasFb) {
        igSpend += adSet.spent * 0.5;
        fbSpend += adSet.spent * 0.5;
      } else if (hasIg) {
        igSpend += adSet.spent;
      } else if (hasFb) {
        fbSpend += adSet.spent;
      } else if (placementLower.includes("advantage")) {
        igSpend += adSet.spent * 0.5;
        fbSpend += adSet.spent * 0.5;
      }
    }

    const bestAge =
      Array.from(ageSpend.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
    const bestCity =
      Array.from(citySpend.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
    const placementCoverage =
      totalReach > 0 ? `${((mobileOrFeedReach / totalReach) * 100).toFixed(1)}%` : "0.0%";
    const splitTotal = igSpend + fbSpend;
    const splitLabel =
      splitTotal > 0
        ? `${Math.round((igSpend / splitTotal) * 100)}% / ${Math.round(
            (fbSpend / splitTotal) * 100
          )}%`
        : "—";

    return {
      topAgeGroup: bestAge,
      topCity: bestCity,
      advantageShare: placementCoverage,
      igFbSplit: splitLabel,
    };
  }, [filteredAdSets]);

  const handleExport = () => {
    downloadCSV(
      "adpilote-audience-analytics.csv",
      ["Segment", "Reach", "Spend", "Leads", "CPL", "Conversion Rate"],
      segments.map((r) => [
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
          value={topAgeGroup}
          valueColor="blue"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Top Location"
          value={topCity}
          icon={<MapPin className="h-4 w-4" />}
        />
        <KpiCard
          label="Mobile / Reels Share"
          value={advantageShare}
          icon={<Smartphone className="h-4 w-4" />}
        />
        <KpiCard
          label="IG vs FB Split"
          value={igFbSplit}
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
              {segments.map((row) => (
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
              {segments.length === 0 ? (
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
        <PaginationBar total={segments.length} />
      </div>
    </div>
  );
}

"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardCheck, Coins, UserSquare } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatIndianNumber } from "@/lib/format";

export default function LeadAnalyticsPage() {
  const { filteredCampaigns, filteredLeads, showToast } = useAdPilot();

  const visibleRows = useMemo(() => {
    return filteredCampaigns.map((camp) => {
      const campLeads = filteredLeads.filter((l) => l.campaignName === camp.name);
      const leadsCount = campLeads.length;
      const contacted = campLeads.filter((l) => l.status !== "New").length;
      const qualified = campLeads.filter(
        (l) => l.status === "Qualified" || l.status === "Converted"
      ).length;
      const converted = campLeads.filter((l) => l.status === "Converted").length;
      const closeRate =
        leadsCount > 0 ? `${((converted / leadsCount) * 100).toFixed(1)}%` : "0.0%";
      return {
        campaignId: camp.id,
        campaign: camp.name,
        leads: leadsCount,
        contacted,
        qualified,
        converted,
        closeRate,
      };
    });
  }, [filteredCampaigns, filteredLeads]);

  const totalLeadsDisplay = filteredLeads.length;
  const qualifiedTotal = filteredLeads.filter(
    (l) => l.status === "Qualified" || l.status === "Converted"
  ).length;
  const convertedTotal = filteredLeads.filter((l) => l.status === "Converted").length;
  const qualifiedRate =
    totalLeadsDisplay > 0
      ? `${((qualifiedTotal / totalLeadsDisplay) * 100).toFixed(1)}%`
      : "0.0%";
  const conversionRate =
    totalLeadsDisplay > 0
      ? `${((convertedTotal / totalLeadsDisplay) * 100).toFixed(1)}%`
      : "0.0%";

  const handleExport = () => {
    downloadCSV(
      "adpilote-lead-analytics.csv",
      ["Campaign", "Leads", "Contacted", "Qualified", "Converted", "Close Rate"],
      visibleRows.map((r) => [
        r.campaign,
        r.leads,
        r.contacted,
        r.qualified,
        r.converted,
        r.closeRate,
      ])
    );
    showToast("CSV exported", "Downloaded adpilote-lead-analytics.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <AnalyticsHeader
        title="Lead Analytics"
        subtitle="Measure Meta Instant Form completion rate, lead quality, and CRM conversion velocity."
        activeTab="leads"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Leads"
          value={formatIndianNumber(totalLeadsDisplay)}
          valueColor="blue"
          icon={<UserSquare className="h-4 w-4" />}
        />
        <KpiCard
          label="Form Completion"
          value="0.0%"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
        <KpiCard
          label="Qualified Rate"
          value={qualifiedRate}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Lead-to-Sale"
          value={conversionRate}
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Lead Analytics Trend"
        primary={{
          label: "Leads",
          color: "#0f4c81",
          getValue: (d) => d.leads,
          formatValue: (v) => `${v} leads`,
        }}
        secondary={{
          label: "ROAS (x)",
          color: "#0ea5e9",
          getValue: (d) => d.roas,
          formatValue: (v) => `${v.toFixed(1)}x`,
        }}
      />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Lead Funnel by Campaign
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Detailed breakdown for selected Meta reporting dimension.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Campaign</th>
                <th className="px-3 py-3">Leads</th>
                <th className="px-3 py-3">Contacted</th>
                <th className="px-3 py-3">Qualified</th>
                <th className="px-3 py-3">Converted</th>
                <th className="px-5 py-3 text-right">Close Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleRows.map((row) => (
                <tr key={row.campaignId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/campaigns/detail?id=${row.campaignId}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {row.campaign}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.leads}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.contacted}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.qualified}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {row.converted}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {row.closeRate}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No lead funnel records match the active topbar filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={visibleRows.length} />
      </div>
    </div>
  );
}

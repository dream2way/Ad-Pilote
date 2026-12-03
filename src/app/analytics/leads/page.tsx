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

const FUNNEL_ROWS = [
  {
    campaignId: "cmp_90124",
    campaign: "Mattress Lead Generation",
    leads: 574,
    contacted: 512,
    qualified: 198,
    converted: 114,
    closeRate: "19.8%",
  },
  {
    campaignId: "cmp_90215",
    campaign: "Instagram Product Promotion",
    leads: 316,
    contacted: 274,
    qualified: 92,
    converted: 51,
    closeRate: "16.1%",
  },
];

export default function LeadAnalyticsPage() {
  const { filteredCampaigns, filteredLeads, selectedClientId, selectedAccountId, showToast } =
    useAdPilot();

  const visibleRows = useMemo(() => {
    const allowed = new Set(filteredCampaigns.map((c) => c.id));
    return FUNNEL_ROWS.filter((r) => allowed.has(r.campaignId));
  }, [filteredCampaigns]);

  const isDefault = selectedClientId === "all" && selectedAccountId === "all";
  const totalLeadsDisplay = isDefault
    ? 1482 + (filteredLeads.length - 7)
    : visibleRows.reduce((sum, r) => sum + r.leads, 0);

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
          badge="+18.6%"
          badgeTone="green"
          icon={<UserSquare className="h-4 w-4" />}
        />
        <KpiCard
          label="Form Completion"
          value="68.4%"
          badge="+4.1%"
          badgeTone="green"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
        <KpiCard
          label="Qualified Rate"
          value="27.8%"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Lead-to-Sale"
          value="16.7%"
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Lead Analytics Trend (Sample)"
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
                      href={`/campaigns/${row.campaignId}`}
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

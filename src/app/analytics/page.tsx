"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { BarChart3, Eye, MousePointerClick, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AnalyticsHeader } from "@/components/AnalyticsHeader";
import { AnalyticsTrendCard } from "@/components/AnalyticsTrendCard";
import { downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

const BASE_ACCOUNT_ROWS = [
  {
    accountId: "act_849201442",
    account: "SKV Primary",
    clientId: "skv-mattress",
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
    accountId: "act_391048219",
    account: "ABC Retail",
    clientId: "abc-electronics",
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
    accountId: "act_552019384",
    account: "XYZ Studio",
    clientId: "xyz-fitness",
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

export default function AnalyticsOverviewPage() {
  const { selectedClientId, selectedAccountId, showToast } = useAdPilot();

  const visibleRows = useMemo(() => {
    return BASE_ACCOUNT_ROWS.filter((r) => {
      if (selectedClientId !== "all" && r.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && r.accountId !== selectedAccountId) return false;
      return true;
    });
  }, [selectedClientId, selectedAccountId]);

  const isDefault = selectedClientId === "all" && selectedAccountId === "all";
  const totalSpend = isDefault
    ? 485200
    : visibleRows.reduce((sum, r) => sum + r.spend, 0);
  const totalImpressions = isDefault
    ? 1248900
    : visibleRows.reduce((sum, r) => sum + r.impressions, 0);
  const totalClicks = visibleRows.reduce((sum, r) => sum + r.clicks, 0);
  const blendedCtr = isDefault
    ? "2.77%"
    : totalImpressions > 0
      ? `${((totalClicks / totalImpressions) * 100).toFixed(2)}%`
      : "0.00%";
  const blendedRoas = isDefault
    ? "4.2x"
    : visibleRows.length > 0
      ? `${(
          visibleRows.reduce((sum, r) => sum + Number.parseFloat(r.roas), 0) /
          visibleRows.length
        ).toFixed(1)}x`
      : "0.0x";

  const handleExport = () => {
    downloadCSV(
      "adpilote-analytics-overview.csv",
      ["Ad Account", "Client", "Spend", "Impressions", "Clicks", "CTR", "Leads", "CPL", "ROAS"],
      visibleRows.map((r) => [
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

      <AnalyticsHeader
        title="Analytics Overview"
        subtitle="Cross-account Meta performance trends across spend, impressions, leads, and ROAS."
        activeTab="overview"
        onExportCsv={handleExport}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Spend"
          value={formatINR(totalSpend)}
          valueColor="blue"
          badge="+12.4%"
          badgeTone="green"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="Impressions"
          value={formatIndianNumber(totalImpressions)}
          badge="+9.8%"
          badgeTone="green"
          icon={<Eye className="h-4 w-4" />}
        />
        <KpiCard
          label="Blended CTR"
          value={blendedCtr}
          badge="+0.11%"
          badgeTone="green"
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Blended ROAS"
          value={blendedRoas}
          badge="+0.4x"
          badgeTone="green"
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Analytics Overview Trend (Sample)"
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
              {visibleRows.map((row) => (
                <tr key={row.account} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/ad-accounts/${row.accountId}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {row.account}
                    </Link>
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
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-xs text-slate-500">
                    No account metrics match the active topbar filter.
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

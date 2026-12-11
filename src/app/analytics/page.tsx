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
import {
  calculateCpl,
  downloadCSV,
  formatExactINR,
  formatIndianNumber,
  roundCurrency,
} from "@/lib/format";

export default function AnalyticsOverviewPage() {
  const { filteredAccounts, filteredCampaigns, showToast } = useAdPilot();

  const visibleRows = useMemo(() => {
    return filteredAccounts.map((acc) => {
      const accCampaigns = filteredCampaigns.filter((c) => c.adAccountId === acc.id);
      const spend = roundCurrency(
        accCampaigns.length > 0
          ? accCampaigns.reduce((s, c) => s + c.spent, 0)
          : acc.spend30d
      );
      const impressions = accCampaigns.reduce((s, c) => s + c.impressions, 0);
      const clicks = accCampaigns.reduce((s, c) => s + c.clicks, 0);
      const leads = accCampaigns.reduce((s, c) => s + c.results, 0);
      const ctr = impressions > 0 ? `${((clicks / impressions) * 100).toFixed(2)}%` : "0.00%";
      const cpl = calculateCpl(spend, leads);
      const roasNum =
        spend > 0
          ? accCampaigns.reduce((s, c) => s + c.roas * c.spent, 0) / spend
          : 0;
      return {
        accountId: acc.id,
        account: acc.name,
        client: acc.clientName,
        spend,
        impressions,
        clicks,
        ctr,
        leads,
        cpl,
        roas: `${roasNum.toFixed(1)}x`,
        roasColor:
          roasNum >= 3.5
            ? "text-emerald-600 dark:text-emerald-400"
            : roasNum > 0
              ? "text-[#1456db] dark:text-blue-400"
              : "text-slate-500 dark:text-slate-400",
      };
    });
  }, [filteredAccounts, filteredCampaigns]);

  const totalSpend = roundCurrency(visibleRows.reduce((sum, r) => sum + r.spend, 0));
  const totalImpressions = visibleRows.reduce((sum, r) => sum + r.impressions, 0);
  const totalClicks = visibleRows.reduce((sum, r) => sum + r.clicks, 0);
  const blendedCtr =
    totalImpressions > 0 ? `${((totalClicks / totalImpressions) * 100).toFixed(2)}%` : "0.00%";
  const blendedRoas =
    totalSpend > 0
      ? `${(
          visibleRows.reduce((sum, r) => sum + Number.parseFloat(r.roas) * r.spend, 0) /
          totalSpend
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
          value={formatExactINR(totalSpend)}
          valueColor="blue"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="Impressions"
          value={formatIndianNumber(totalImpressions)}
          icon={<Eye className="h-4 w-4" />}
        />
        <KpiCard
          label="Blended CTR"
          value={blendedCtr}
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Blended ROAS"
          value={blendedRoas}
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      <AnalyticsTrendCard
        title="Analytics Overview Trend"
        primary={{
          label: "Ad Spend (₹)",
          color: "#0f4c81",
          getValue: (d) => d.spend,
          formatValue: (v) => formatExactINR(v),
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
                <tr key={row.accountId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/ad-accounts/detail?id=${row.accountId}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {row.account}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{row.client}</td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(row.spend)}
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
                    {row.cpl ? formatExactINR(row.cpl) : "—"}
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

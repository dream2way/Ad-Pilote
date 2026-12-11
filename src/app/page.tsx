"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bot,
  Check,
  ChevronDown,
  Download,
  Filter,
  Plus,
  Search,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { DateRangePicker } from "@/components/DateRangePicker";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { OverviewTrendChart } from "@/components/ui/TrendChart";
import {
  calculateCpl,
  cn,
  downloadCSV,
  formatExactINR,
  formatIndianNumber,
  formatINR,
  roundCurrency,
} from "@/lib/format";

type TrendTab = "Spend & Leads" | "CPL & ROAS" | "Reach & Impressions" | "Campaigns";

function formatDeltaBadge(
  current: number,
  previous: number | undefined,
  lowerIsBetter = false
): { badge?: string; badgeTone?: "green" | "red"; badgeTrend?: "up" | "down" } {
  if (previous === undefined || previous <= 0) return {};
  const pct = ((current - previous) / previous) * 100;
  if (!Number.isFinite(pct)) return {};
  const rounded = Math.round(pct * 10) / 10;
  const isUp = rounded >= 0;
  const good = lowerIsBetter ? !isUp : isUp;
  return {
    badge: `${isUp ? "+" : ""}${rounded.toFixed(1)}%`,
    badgeTone: good ? "green" : "red",
    badgeTrend: isUp ? "up" : "down",
  };
}

export default function OverviewPage() {
  const {
    filteredAccounts,
    filteredCampaigns,
    filteredLeads,
    dailyTrendPoints,
    prevPeriodSummary,
    comparePrevPeriod,
    setComparePrevPeriod,
    notifications,
    showToast,
  } = useAdPilot();

  const [trendTab, setTrendTab] = useState<TrendTab>("Spend & Leads");
  const [campaignQuery, setCampaignQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All Status" | "Active" | "Paused" | "Draft">(
    "All Status"
  );

  const metrics = useMemo(() => {
    const spend = roundCurrency(filteredCampaigns.reduce((s, c) => s + c.spent, 0));
    const impressions = filteredCampaigns.reduce((s, c) => s + c.impressions, 0);
    const reach = filteredCampaigns.reduce((s, c) => s + c.reach, 0);
    const clicks = filteredCampaigns.reduce((s, c) => s + c.clicks, 0);
    const leads = filteredCampaigns.reduce((s, c) => s + c.results, 0);
    const cpl = calculateCpl(spend, leads);
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
    const cpc = clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0;
    const cpm = impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : 0;
    const convertedLeads = filteredLeads.filter((l) => l.status === "Converted").length;
    const salesAndConvResults = filteredCampaigns
      .filter((c) => c.objective === "Conversions" || c.objective === "Sales")
      .reduce((s, c) => s + c.results, 0);
    const conversions = convertedLeads > 0 ? convertedLeads : salesAndConvResults;
    const convRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
    const roas =
      spend > 0
        ? Number(
            (
              filteredCampaigns.reduce((s, c) => s + c.roas * c.spent, 0) / spend
            ).toFixed(1)
          )
        : 0;

    return {
      spend,
      impressions,
      reach,
      clicks,
      leads,
      cpl,
      ctr,
      cpc,
      cpm,
      conversions,
      convRate,
      roas,
    };
  }, [filteredCampaigns, filteredLeads]);

  const visibleCampaigns = useMemo(() => {
    const q = campaignQuery.trim().toLowerCase();
    return filteredCampaigns.filter((c) => {
      if (statusFilter !== "All Status" && c.status !== statusFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.clientName.toLowerCase().includes(q) &&
        !c.adAccountId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filteredCampaigns, campaignQuery, statusFilter]);

  const handleExportOverview = () => {
    downloadCSV(
      "adpilote-overview-report.csv",
      ["Campaign Name", "Client", "Ad Account", "Status", "Objective", "Spend (INR)", "Results", "CPL (INR)", "ROAS"],
      visibleCampaigns.map((c) => [
        c.name,
        c.clientName,
        c.adAccountId,
        c.status,
        c.objective,
        c.spent,
        c.results,
        c.cpl,
        `${c.roas}x`,
      ])
    );
    showToast("Report exported", "Downloaded adpilote-overview-report.csv");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner
        message={
          filteredAccounts.length > 0
            ? `Live Meta Workspace: Showing synced metrics across ${filteredAccounts.length} connected Meta ad account(s).`
            : "Connect a Meta Ad Account under Integrations or create a campaign to populate live advertising metrics."
        }
        subMessage={
          filteredAccounts[0]?.lastSync
            ? `Last sync: ${filteredAccounts[0].lastSync}`
            : undefined
        }
        rightLabel=""
      />

      {/* Page Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor your advertising performance across all connected Meta accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Selector */}
          <DateRangePicker />

          {/* Compare prev. period */}
          <button
            type="button"
            onClick={() => setComparePrevPeriod(!comparePrevPeriod)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition",
              comparePrevPeriod
                ? "border-blue-200 bg-white text-slate-800 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100"
                : "border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
            )}
          >
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-white",
                comparePrevPeriod ? "bg-[#1456db]" : "border border-slate-300 bg-transparent"
              )}
            >
              {comparePrevPeriod ? <Check className="h-2.5 w-2.5" /> : null}
            </span>
            <span>Compare prev. period</span>
          </button>

          {/* Export Report */}
          <button
            type="button"
            onClick={handleExportOverview}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Report</span>
          </button>

          {/* + Create Campaign */}
          <Link
            href="/campaigns/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Campaign</span>
          </Link>
        </div>
      </div>

      {/* 12 KPI Grid (4 x 3) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Ad Spend"
          value={formatExactINR(metrics.spend)}
          {...(comparePrevPeriod
            ? formatDeltaBadge(metrics.spend, prevPeriodSummary?.spend)
            : {})}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
          tooltip="Total Meta ad spend across selected clients & accounts"
        />
        <KpiCard
          label="Total Impressions"
          value={formatIndianNumber(metrics.impressions)}
          {...(comparePrevPeriod
            ? formatDeltaBadge(metrics.impressions, prevPeriodSummary?.impressions)
            : {})}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Total Reach"
          value={formatIndianNumber(metrics.reach)}
          {...(comparePrevPeriod
            ? formatDeltaBadge(metrics.reach, prevPeriodSummary?.reach)
            : {})}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Total Clicks"
          value={formatIndianNumber(metrics.clicks)}
          {...(comparePrevPeriod
            ? formatDeltaBadge(metrics.clicks, prevPeriodSummary?.clicks)
            : {})}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />

        <KpiCard
          label="Total Leads"
          value={formatIndianNumber(metrics.leads)}
          {...(comparePrevPeriod
            ? formatDeltaBadge(metrics.leads, prevPeriodSummary?.leads)
            : {})}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Cost Per Lead (CPL)"
          value={formatExactINR(metrics.cpl)}
          {...(comparePrevPeriod
            ? formatDeltaBadge(metrics.cpl, prevPeriodSummary?.cpl, true)
            : {})}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="CTR (All)"
          value={`${metrics.ctr.toFixed(2)}%`}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="CPC (Avg.)"
          value={formatINR(metrics.cpc, 2)}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />

        <KpiCard
          label="CPM"
          value={formatINR(metrics.cpm, 2)}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Total Conversions"
          value={formatIndianNumber(metrics.conversions)}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Conversion Rate"
          value={`${metrics.convRate.toFixed(2)}%`}
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
        <KpiCard
          label="ROAS"
          value={`${metrics.roas.toFixed(1)}x`}
          valueColor="blue"
          subtitle={comparePrevPeriod ? "Comparing prev. period" : "Selected date window"}
        />
      </div>

      {/* Middle Split: Trends Chart + AI Performance Overview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Advertising Performance Trends
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daily spend, leads, CPL, ROAS, and campaign comparison
            </p>
          </div>

          <div className="mb-5 inline-flex flex-wrap rounded-xl border border-slate-200/80 bg-slate-50/70 p-1 dark:border-slate-800 dark:bg-slate-800/60">
            {(
              ["Spend & Leads", "CPL & ROAS", "Reach & Impressions", "Campaigns"] as TrendTab[]
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTrendTab(tab)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  trendTab === tab
                    ? "bg-white text-[#1456db] shadow-xs dark:bg-slate-900 dark:text-blue-400"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <OverviewTrendChart
            data={dailyTrendPoints}
            campaigns={filteredCampaigns}
            activeTab={trendTab}
          />
        </div>

        {/* AI Performance Overview Card */}
        <div className="flex flex-col justify-between rounded-xl border border-amber-300/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-4 dark:border-amber-800/70 dark:bg-slate-900">
          <div>
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  AI Performance Overview
                </h2>
                <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  AdPilot AI
                </p>
              </div>
            </div>

            {filteredCampaigns.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                No campaigns active yet. Connect a Meta ad account or create your first campaign
                to generate AI performance diagnostics.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {(() => {
                  const topCampaign = [...filteredCampaigns].sort((a, b) => b.roas - a.roas)[0];
                  const highCplCampaign = [...filteredCampaigns]
                    .filter((c) => c.cpl > 0)
                    .sort((a, b) => b.cpl - a.cpl)[0];
                  return (
                    <>
                      <div className="rounded-lg border border-slate-200/90 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                        <div className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                          Top Performing
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                          {topCampaign.name} ({topCampaign.clientName})
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {topCampaign.roas.toFixed(1)}x ROAS · {formatExactINR(topCampaign.cpl)} CPL
                        </div>
                      </div>
                      {highCplCampaign ? (
                        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                          <div className="text-[10px] font-bold tracking-wider text-rose-700 uppercase dark:text-rose-400">
                            Highest CPL
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                            {highCplCampaign.name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                            {formatExactINR(highCplCampaign.cpl)} CPL · {highCplCampaign.ctr.toFixed(2)}% CTR
                          </div>
                        </div>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          <Link
            href="/ai-insights/analysis"
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>View Detailed AI Analysis</span>
          </Link>
        </div>
      </div>

      {/* Bottom Split: Campaign Performance + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Campaign Performance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active and paused Meta campaigns across connected accounts
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={campaignQuery}
                  onChange={(e) => setCampaignQuery(e.target.value)}
                  placeholder="Filter campaigns..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="relative">
                <Filter className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 text-slate-400" />
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "All Status" | "Active" | "Paused" | "Draft"
                    )
                  }
                  aria-label="Campaign Status Filter"
                  className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pr-7 pl-7 text-xs font-medium text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option>All Status</option>
                  <option>Active</option>
                  <option>Paused</option>
                  <option>Draft</option>
                </select>
                <ChevronDown className="pointer-events-none absolute top-2.5 right-2 h-3.5 w-3.5 text-slate-400" />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Campaign Name</th>
                  <th className="px-3 py-3">Client</th>
                  <th className="px-3 py-3">Ad Account</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Objective</th>
                  <th className="px-3 py-3 text-right">Spend</th>
                  <th className="px-3 py-3 text-right">CPL</th>
                  <th className="px-5 py-3 text-right">ROAS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleCampaigns.map((c) => (
                  <tr
                    key={c.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      <Link href={`/campaigns/detail?id=${c.id}`} className="hover:text-[#1456db] hover:underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{c.clientName}</td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {c.adAccountId}
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge label={c.status} showDot />
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{c.objective}</td>
                    <td className="px-3 py-3.5 text-right font-medium tabular-nums text-slate-800 dark:text-slate-200">
                      {formatExactINR(c.spent)}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {c.cpl ? formatExactINR(c.cpl) : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {c.roas ? `${c.roas.toFixed(1)}x` : "—"}
                    </td>
                  </tr>
                ))}
                {visibleCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      No campaigns yet.{" "}
                      <Link href="/campaigns/new" className="font-semibold text-[#1456db] hover:underline">
                        Create your first campaign
                      </Link>
                      .
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <span className="text-[11px] font-medium text-slate-400">Live Feed</span>
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
              No recent activity yet.
            </div>
          ) : null}

          <ul className="space-y-4">
            {notifications.map((item) => {
              const categoryMeta = {
                "New Leads": {
                  icon: Users,
                  style: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
                },
                "Budget Alert": {
                  icon: Zap,
                  style: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
                },
                "AI Insight": {
                  icon: Bot,
                  style: "bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400",
                },
                Integration: {
                  icon: Activity,
                  style: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
                },
                Workspace: {
                  icon: Users,
                  style: "bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400",
                },
              }[item.category];
              const Icon = categoryMeta.icon;
              const badgeStyle = categoryMeta.style;

              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="group flex items-start gap-3 rounded-lg transition hover:opacity-90"
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                        badgeStyle
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium leading-snug text-slate-800 group-hover:text-[#1456db] dark:text-slate-200">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {item.timeAgo} · {item.category}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

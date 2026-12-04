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
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { OverviewTrendChart } from "@/components/ui/TrendChart";
import { PERFORMANCE_TREND_30D } from "@/lib/seed-data";
import { cn, downloadCSV, formatIndianNumber, formatINR } from "@/lib/format";

type TrendTab = "Spend & Leads" | "CPL & ROAS" | "Reach & Impressions" | "Campaigns";

export default function OverviewPage() {
  const {
    filteredCampaigns,
    selectedClientId,
    selectedAccountId,
    dateRange,
    setDateRange,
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

  const isDefaultAll = selectedClientId === "all" && selectedAccountId === "all";

  const metrics = useMemo(() => {
    if (isDefaultAll) {
      return {
        spend: 485200,
        impressions: 1248900,
        reach: 892400,
        clicks: 34620,
        leads: 1482,
        cpl: 327,
        ctr: 2.77,
        cpc: 14.01,
        cpm: 388.5,
        conversions: 618,
        convRate: 1.79,
        roas: 4.2,
      };
    }
    const spend = filteredCampaigns.reduce((s, c) => s + c.spent, 0);
    const impressions = filteredCampaigns.reduce((s, c) => s + c.impressions, 0);
    const reach = filteredCampaigns.reduce((s, c) => s + c.reach, 0);
    const clicks = filteredCampaigns.reduce((s, c) => s + c.clicks, 0);
    const leads = filteredCampaigns.reduce((s, c) => s + c.results, 0);
    const cpl = leads > 0 ? Math.round(spend / leads) : 0;
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
    const cpc = clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0;
    const cpm = impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : 0;
    const conversions = Math.round(leads * 0.42);
    const convRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
    const roas =
      filteredCampaigns.length > 0
        ? Number(
            (
              filteredCampaigns.reduce((s, c) => s + c.roas, 0) / filteredCampaigns.length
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
  }, [isDefaultAll, filteredCampaigns]);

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
        message="Demonstration Data: Metrics shown below are realistic sample Meta Ads figures for prototype evaluation, not live Meta Marketing API data."
        subMessage="Last sample sync: Today, 09:42 IST"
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
          <div className="relative">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              aria-label="Date Range"
              className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option>Last 30 Days (Nov 2 – Dec 1)</option>
              <option>Last 7 Days (Nov 25 – Dec 1)</option>
              <option>Last 90 Days (Sep 3 – Dec 1)</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
          </div>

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
          value={formatINR(metrics.spend)}
          badge={comparePrevPeriod ? "+12.4%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs ₹4,31,670 prev. period" : "Selected date window"}
          tooltip="Total Meta ad spend across selected clients & accounts"
        />
        <KpiCard
          label="Total Impressions"
          value={formatIndianNumber(metrics.impressions)}
          badge={comparePrevPeriod ? "+9.8%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 11,37,400 prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Total Reach"
          value={formatIndianNumber(metrics.reach)}
          badge={comparePrevPeriod ? "+7.1%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 8,33,200 prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Total Clicks"
          value={formatIndianNumber(metrics.clicks)}
          badge={comparePrevPeriod ? "+14.2%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 30,315 prev. period" : "Selected date window"}
        />

        <KpiCard
          label="Total Leads"
          value={formatIndianNumber(metrics.leads)}
          badge={comparePrevPeriod ? "+18.6%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 1,249 prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Cost Per Lead (CPL)"
          value={formatINR(metrics.cpl)}
          badge={comparePrevPeriod ? "-5.4%" : undefined}
          badgeTone="green"
          badgeTrend="down"
          subtitle={comparePrevPeriod ? "vs ₹346 prev. period" : "Selected date window"}
        />
        <KpiCard
          label="CTR (All)"
          value={`${metrics.ctr.toFixed(2)}%`}
          badge={comparePrevPeriod ? "+0.11%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 2.66% prev. period" : "Selected date window"}
        />
        <KpiCard
          label="CPC (Avg.)"
          value={formatINR(metrics.cpc, 2)}
          badge={comparePrevPeriod ? "+2.1%" : undefined}
          badgeTone="amber"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs ₹13.72 prev. period" : "Selected date window"}
        />

        <KpiCard
          label="CPM"
          value={formatINR(metrics.cpm, 2)}
          badge={comparePrevPeriod ? "-3.2%" : undefined}
          badgeTone="green"
          badgeTrend="down"
          subtitle={comparePrevPeriod ? "vs ₹401.30 prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Total Conversions"
          value={formatIndianNumber(metrics.conversions)}
          badge={comparePrevPeriod ? "+15.8%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 534 prev. period" : "Selected date window"}
        />
        <KpiCard
          label="Conversion Rate"
          value={`${metrics.convRate.toFixed(2)}%`}
          badge={comparePrevPeriod ? "+0.08%" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 1.71% prev. period" : "Selected date window"}
        />
        <KpiCard
          label="ROAS"
          value={`${metrics.roas.toFixed(1)}x`}
          valueColor="blue"
          badge={comparePrevPeriod ? "+0.4x" : undefined}
          badgeTone="green"
          badgeTrend="up"
          subtitle={comparePrevPeriod ? "vs 3.8x prev. period" : "Selected date window"}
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
              Daily spend, leads, CPL, ROAS, and campaign comparison (Sample Data)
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

          <OverviewTrendChart data={PERFORMANCE_TREND_30D} activeTab={trendTab} />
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
                  AdPilot AI · Demo Insights
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Overall portfolio ROAS improved to 4.2x (+0.4x) this period, driven by strong Meta
              Lead Form conversion efficiency on SKV Mattress.
            </p>

            <div className="mt-4 space-y-2.5">
              <div className="rounded-lg border border-slate-200/90 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                  Best Performing
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Mattress Lead Generation (SKV)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  4.6x ROAS · ₹248 CPL (-16% vs avg)
                </div>
              </div>

              <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                <div className="text-[10px] font-bold tracking-wider text-rose-700 uppercase dark:text-rose-400">
                  Requires Attention
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Summer Sales Campaign (ABC)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                  CPL rose +18% to ₹412 · CTR 1.42%
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
                <div className="text-[10px] font-bold tracking-wider text-amber-800 uppercase dark:text-amber-300">
                  Optimization Opportunity (Est.)
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                  Reallocating ₹15,000/wk from low-CTR Placements to Instagram Reels is estimated to
                  reduce blended CPL by ~12% (84% confidence).
                </p>
              </div>
            </div>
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
                      <Link href={`/campaigns/${c.id}`} className="hover:text-[#1456db] hover:underline">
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
                      {formatINR(c.spent)}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {c.cpl ? formatINR(c.cpl) : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {c.roas ? `${c.roas.toFixed(1)}x` : "—"}
                    </td>
                  </tr>
                ))}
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
            <span className="text-[11px] font-medium text-slate-400">Sample Feed</span>
          </div>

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

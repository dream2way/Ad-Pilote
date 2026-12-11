"use client";

import React, { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CheckCircle2,
  Network,
  RefreshCw,
  Users,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import {
  fetchPlatformOverview,
  type PlatformOverviewMetrics,
} from "@/lib/admin/client";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { TrendChart } from "@/components/ui/TrendChart";
import type { DailyMetricPoint } from "@/lib/types";

interface PlatformModuleRow {
  id: string;
  name: string;
  status: "Operational" | "Normal";
  statusVariant: "green" | "blue" | "peach";
  keyMetric: string;
  href: string;
}

export default function PlatformAdminDashboardPage() {
  const { clients, teamMembers, adAccounts, aiThreads, showToast } = useAdPilot();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<PlatformOverviewMetrics>({
    totalOrganizations: 0,
    activeUsers: 0,
    totalUsers: 0,
    connectedMetaAccounts: 0,
    apiSuccessRate: null,
    apiCalls24h: 0,
    aiQueries30d: 0,
    aiThreadsTotal: 0,
    activeSubscriptions: 0,
    recentLogsCount: 0,
    connectedBackend: false,
  });
  const tableTitleId = useId();

  const fetchOverviewData = useCallback(async () => {
    return fetchPlatformOverview({
      clientsCount: clients.length,
      usersCount: teamMembers.length,
      adAccountsCount: adAccounts.length,
      aiThreadsCount: aiThreads.length,
    });
  }, [adAccounts.length, aiThreads.length, clients.length, teamMembers.length]);

  const loadOverview = useCallback(
    async (notify = false) => {
      setLoading(true);
      try {
        const next = await fetchOverviewData();
        setMetrics(next);
        if (notify) {
          showToast("Platform metrics refreshed");
        }
      } catch (err) {
        showToast(
          "Failed to load platform overview",
          err instanceof Error ? err.message : "Unknown error",
          "warning"
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchOverviewData, showToast]
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const next = await fetchOverviewData();
        if (!cancelled) setMetrics(next);
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load platform overview",
            err instanceof Error ? err.message : "Unknown error",
            "warning"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchOverviewData, showToast]);

  const platformModules: PlatformModuleRow[] = [
    {
      id: "mod-users",
      name: "User Management",
      status: "Operational",
      statusVariant: "green",
      keyMetric: `${metrics.activeUsers} active / ${metrics.totalUsers} total user(s)`,
      href: "/admin/users",
    },
    {
      id: "mod-orgs",
      name: "Organization Management",
      status: "Operational",
      statusVariant: "green",
      keyMetric: `${metrics.totalOrganizations} tenant organization(s)`,
      href: "/admin/organizations",
    },
    {
      id: "mod-subs",
      name: "Subscription & Billing",
      status: "Operational",
      statusVariant: "green",
      keyMetric: `${metrics.activeSubscriptions} active subscription(s)`,
      href: "/admin/subscriptions",
    },
    {
      id: "mod-api",
      name: "Meta API Usage Monitoring",
      status: "Normal",
      statusVariant: "blue",
      keyMetric: `${metrics.connectedMetaAccounts} Meta account(s) · ${metrics.apiCalls24h} calls (24h)`,
      href: "/admin/api-usage",
    },
    {
      id: "mod-ai",
      name: "AI Usage Monitoring",
      status: "Normal",
      statusVariant: "peach",
      keyMetric: `${metrics.aiQueries30d} queries (30d) · ${metrics.aiThreadsTotal} thread(s)`,
      href: "/admin/ai-usage",
    },
    {
      id: "mod-health",
      name: "System Health Monitoring",
      status: "Operational",
      statusVariant: "green",
      keyMetric: metrics.connectedBackend ? "Live Cloud Probes Active" : "Local Telemetry Mode",
      href: "/admin/system-health",
    },
    {
      id: "mod-logs",
      name: "Platform Activity Logs",
      status: "Normal",
      statusVariant: "blue",
      keyMetric: `${metrics.recentLogsCount} recent audit event(s)`,
      href: "/admin/logs",
    },
  ];

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Super-Admin Console: Platform-wide metrics across all AdPilot(e) tenant organizations." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor global users, organizations, Meta API usage, AI consumption, subscriptions, and system health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadOverview(true)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <Link
            href="/admin/system-health"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>System Health</span>
          </Link>

          <Link
            href="/admin/users"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Manage Users</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Organizations"
          value={loading ? "…" : String(metrics.totalOrganizations)}
          subtitle={`${metrics.activeSubscriptions} active subscription(s)`}
          valueColor="blue"
          icon={<Building2 className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Active Users"
          value={loading ? "…" : String(metrics.activeUsers)}
          subtitle={`${metrics.totalUsers} total registered`}
          icon={<Users className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Connected Meta Accounts"
          value={loading ? "…" : String(metrics.connectedMetaAccounts)}
          subtitle={`${metrics.apiCalls24h} API calls (24h)`}
          icon={<Network className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="API Success Rate"
          value={
            loading
              ? "…"
              : metrics.apiSuccessRate !== null
                ? `${metrics.apiSuccessRate.toFixed(1)}%`
                : "—"
          }
          subtitle={metrics.apiCalls24h > 0 ? "Based on 24h Meta telemetry" : "No 24h API calls recorded"}
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                7-Day Platform Activity
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Daily Meta Graph API calls vs AI Analyst queries across all tenants.
              </p>
            </div>
            <Link
              href="/admin/api-usage"
              className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
            >
              API Usage →
            </Link>
          </div>
          {(metrics.dailySeries ?? []).length > 0 ? (
            <TrendChart
              data={(metrics.dailySeries ?? []).map(
                (pt): DailyMetricPoint => ({
                  isoDate: pt.isoDate,
                  date: pt.date,
                  spend: pt.apiCalls,
                  leads: pt.aiQueries,
                  cpl: pt.errors,
                  roas: 0,
                  reach: 0,
                  impressions: 0,
                })
              )}
              height={210}
              primary={{
                label: "Meta API Calls",
                color: "#1456db",
                getValue: (d) => d.spend,
                formatValue: (v) => `${Math.round(v)} calls`,
              }}
              secondary={{
                label: "AI Queries",
                color: "#0ea5e9",
                getValue: (d) => d.leads,
                formatValue: (v) => `${Math.round(v)} queries`,
              }}
            />
          ) : (
            <div className="flex h-[210px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
              No 7-day cross-tenant telemetry events recorded yet.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Recent Platform Alerts &amp; Logs
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Latest administrative, billing, and API events.
              </p>
            </div>
            <Link
              href="/admin/logs"
              className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
            >
              View All →
            </Link>
          </div>
          {(metrics.recentLogs ?? []).length === 0 ? (
            <div className="flex h-[210px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
              No recent platform alerts or audit events.
            </div>
          ) : (
            <ul className="max-h-[210px] divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
              {(metrics.recentLogs ?? []).map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {log.event}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {log.actor} · {log.organization}
                    </p>
                  </div>
                  <StatusBadge label={log.severity} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={tableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
            Platform Modules
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Quick navigation to all super-admin operations.
          </p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby={tableTitleId}
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Module</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Key Metric</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {platformModules.map((mod) => (
                <tr key={mod.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                    {mod.name}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={mod.status} variant={mod.statusVariant} />
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {mod.keyMetric}
                  </td>
                  <td className="px-5 py-3.5">
                    <Link
                      href={mod.href}
                      className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={platformModules.length}
          page={page}
          pageSize={10}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

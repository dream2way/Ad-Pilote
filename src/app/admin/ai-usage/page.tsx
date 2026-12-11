"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Coins,
  Cpu,
  Download,
  Gauge,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Workflow,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import {
  downloadAdminCsv,
  fetchAiUsageTelemetry,
  updatePlatformAiConfig,
  type AiUsageResponse,
  type PlatformAiConfig,
} from "@/lib/admin/client";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

const PAGE_SIZE = 10;

function formatLatency(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${ms}ms`;
}

export default function AiUsageMonitoringPage() {
  const { aiThreads, showToast } = useAdPilot();
  const localQueryCount = aiThreads.reduce(
    (sum, t) => sum + t.messages.filter((m) => m.sender === "user").length,
    0
  );

  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [tenantPage, setTenantPage] = useState(1);
  const [eventsPage, setEventsPage] = useState(1);

  const [data, setData] = useState<AiUsageResponse>({
    queries30d: localQueryCount,
    automatedAudits30d: 0,
    avgLatencyMs: null,
    guardrailBlocks30d: 0,
    totalTokens30d: 0,
    estimatedCostUsd30d: 0,
    config: {
      maxQueriesPerUserPerDay: 200,
      tierDailyLimits: { free: 25, pro: 200, agency: 1000 },
      maxTokensPerRequest: 4096,
      guardrailsEnabled: true,
      campaignBuilderEnabled: true,
    },
    perTenant: [],
    recentEvents: [],
  });
  const [draftConfig, setDraftConfig] = useState<PlatformAiConfig>(data.config);

  const tenantTableId = useId();
  const eventsTableId = useId();

  const loadTelemetry = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAiUsageTelemetry(localQueryCount);
      setData(res);
      setDraftConfig({
        ...res.config,
        tierDailyLimits: res.config.tierDailyLimits ?? {
          free: 25,
          pro: res.config.maxQueriesPerUserPerDay,
          agency: 1000,
        },
      });
    } catch (err) {
      showToast(
        "Failed to load AI usage telemetry",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setLoading(false);
    }
  }, [localQueryCount, showToast]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetchAiUsageTelemetry(localQueryCount);
        if (cancelled) return;
        setData(res);
        setDraftConfig({
          ...res.config,
          tierDailyLimits: res.config.tierDailyLimits ?? {
            free: 25,
            pro: res.config.maxQueriesPerUserPerDay,
            agency: 1000,
          },
        });
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load AI usage telemetry",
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
  }, [localQueryCount, showToast]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingConfig) return;
    setSavingConfig(true);
    try {
      const saved = await updatePlatformAiConfig(draftConfig);
      setDraftConfig(saved);
      setData((prev) => ({ ...prev, config: saved }));
      showToast(
        "AI rate limits & guardrails saved",
        `Starter: ${saved.tierDailyLimits?.free ?? 25}/day · Pro: ${saved.tierDailyLimits?.pro ?? saved.maxQueriesPerUserPerDay}/day · Agency: ${saved.tierDailyLimits?.agency ?? 1000}/day`
      );
    } catch (err) {
      showToast(
        "Failed to save AI configuration",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const paginatedTenants = useMemo(() => {
    const start = (tenantPage - 1) * PAGE_SIZE;
    return data.perTenant.slice(start, start + PAGE_SIZE);
  }, [data.perTenant, tenantPage]);

  const paginatedEvents = useMemo(() => {
    const start = (eventsPage - 1) * PAGE_SIZE;
    return data.recentEvents.slice(start, start + PAGE_SIZE);
  }, [data.recentEvents, eventsPage]);

  const handleExportCsv = () => {
    downloadAdminCsv(
      "adpilote-ai-usage-tenants.csv",
      [
        "Organization",
        "Email",
        "Chat Queries",
        "Blueprints",
        "Audits",
        "Total Tokens",
        "Avg Latency (ms)",
        "Guardrail Blocks",
        "Est. Cost (USD)",
      ],
      data.perTenant.map((t) => [
        t.organization,
        t.email,
        t.chatQueries,
        t.blueprints,
        t.audits,
        t.totalTokens,
        t.avgLatencyMs ?? "",
        t.blocks,
        t.estimatedCostUsd,
      ])
    );
    showToast("Exported AI usage CSV", `${data.perTenant.length} tenant row(s).`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Usage Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track AdPilot AI assistant queries, campaign blueprints, automated audits, tokens, latency, and per-tier rate limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => void loadTelemetry()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <Link
            href="/admin"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin Dashboard</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="AI Queries (30d)"
          value={String(data.queries30d)}
          subtitle={`${data.totalTokens30d.toLocaleString()} tokens consumed`}
          valueColor="blue"
          icon={<Sparkles className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Automated Audits"
          value={String(data.automatedAudits30d)}
          subtitle="Diagnostic & rule audits"
          icon={<Workflow className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Avg. Response Time"
          value={formatLatency(data.avgLatencyMs)}
          subtitle={`Est. Cost: $${data.estimatedCostUsd30d.toFixed(4)}`}
          icon={<Gauge className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Safety Guardrail Blocks"
          value={String(data.guardrailBlocks30d)}
          subtitle="Safety + rate-limit blocks"
          icon={<Shield className="h-3.5 w-3.5" />}
        />
      </div>

      {/* Rate Limits & Guardrail Controls */}
      <form
        onSubmit={handleSaveConfig}
        className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Tiered AI Rate Limits &amp; Safety Guardrails
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Enforced server-side by <code className="font-mono">aiAnalyst</code> based on each tenant&apos;s subscription tier.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingConfig ? "Saving..." : "Save Policy"}</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="ai-limit-free"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Starter Tier (Queries / Day)
            </label>
            <input
              id="ai-limit-free"
              type="number"
              min={1}
              max={10000}
              value={draftConfig.tierDailyLimits?.free ?? 25}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  tierDailyLimits: {
                    free: Number(e.target.value),
                    pro: prev.tierDailyLimits?.pro ?? prev.maxQueriesPerUserPerDay,
                    agency: prev.tierDailyLimits?.agency ?? 1000,
                  },
                }))
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="ai-limit-pro"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Pro Tier (Queries / Day)
            </label>
            <input
              id="ai-limit-pro"
              type="number"
              min={1}
              max={10000}
              value={draftConfig.tierDailyLimits?.pro ?? draftConfig.maxQueriesPerUserPerDay}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  maxQueriesPerUserPerDay: Number(e.target.value),
                  tierDailyLimits: {
                    free: prev.tierDailyLimits?.free ?? 25,
                    pro: Number(e.target.value),
                    agency: prev.tierDailyLimits?.agency ?? 1000,
                  },
                }))
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="ai-limit-agency"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Agency Suite (Queries / Day)
            </label>
            <input
              id="ai-limit-agency"
              type="number"
              min={1}
              max={10000}
              value={draftConfig.tierDailyLimits?.agency ?? 1000}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  tierDailyLimits: {
                    free: prev.tierDailyLimits?.free ?? 25,
                    pro: prev.tierDailyLimits?.pro ?? prev.maxQueriesPerUserPerDay,
                    agency: Number(e.target.value),
                  },
                }))
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="ai-max-tokens"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Max Output Tokens / Request
            </label>
            <input
              id="ai-max-tokens"
              type="number"
              min={512}
              max={8192}
              step={256}
              value={draftConfig.maxTokensPerRequest}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  maxTokensPerRequest: Number(e.target.value),
                }))
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <input
              type="checkbox"
              checked={draftConfig.guardrailsEnabled}
              onChange={(e) =>
                setDraftConfig((prev) => ({ ...prev, guardrailsEnabled: e.target.checked }))
              }
              className="accent-[#1456db]"
            />
            <span>
              <span className="block font-semibold text-slate-900 dark:text-white">
                Safety Guardrails Active
              </span>
              <span className="text-[11px] text-slate-500">Block flagged Gemini prompts</span>
            </span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <input
              type="checkbox"
              checked={draftConfig.campaignBuilderEnabled}
              onChange={(e) =>
                setDraftConfig((prev) => ({ ...prev, campaignBuilderEnabled: e.target.checked }))
              }
              className="accent-[#1456db]"
            />
            <span>
              <span className="block font-semibold text-slate-900 dark:text-white">
                AI Campaign Builder
              </span>
              <span className="text-[11px] text-slate-500">Allow blueprint generation</span>
            </span>
          </label>
        </div>
      </form>

      {/* Per-Tenant AI Consumption Table */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id={tenantTableId} className="text-base font-semibold text-slate-900 dark:text-white">
              AI Usage by Tenant (30d)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Token usage, latency, and estimated Gemini cost per workspace user.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Coins className="h-3.5 w-3.5" />
            <span>Total Cost: ${data.estimatedCostUsd30d.toFixed(4)}</span>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={tenantTableId} className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">User / Organization</th>
                <th className="px-3 py-3">Chat</th>
                <th className="px-3 py-3">Blueprints</th>
                <th className="px-3 py-3">Audits</th>
                <th className="px-3 py-3">Tokens</th>
                <th className="px-3 py-3">Avg Latency</th>
                <th className="px-3 py-3">Blocks</th>
                <th className="px-5 py-3 text-right">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedTenants.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500">
                    No cross-tenant AI telemetry events recorded yet.
                  </td>
                </tr>
              ) : null}
              {paginatedTenants.map((row) => (
                <tr key={row.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {row.organization}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.email}</div>
                  </td>
                  <td className="px-3 py-3 tabular-nums">{row.chatQueries}</td>
                  <td className="px-3 py-3 tabular-nums">{row.blueprints}</td>
                  <td className="px-3 py-3 tabular-nums">{row.audits}</td>
                  <td className="px-3 py-3 tabular-nums">{row.totalTokens.toLocaleString()}</td>
                  <td className="px-3 py-3 tabular-nums">{formatLatency(row.avgLatencyMs)}</td>
                  <td className="px-3 py-3 tabular-nums">{row.blocks}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    ${row.estimatedCostUsd.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={data.perTenant.length}
          page={tenantPage}
          pageSize={PAGE_SIZE}
          onPageChange={setTenantPage}
        />
      </div>

      {/* Recent AI Events */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={eventsTableId} className="text-base font-semibold text-slate-900 dark:text-white">
            Recent AI Execution Events
          </h2>
        </div>
        <div tabIndex={0} role="region" aria-labelledby={eventsTableId} className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">User</th>
                <th className="px-3 py-3">Mode</th>
                <th className="px-3 py-3">Model</th>
                <th className="px-3 py-3">Tokens</th>
                <th className="px-3 py-3">Latency</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-xs text-slate-500">
                    No recent AI events logged yet.
                  </td>
                </tr>
              ) : null}
              {paginatedEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-2.5 tabular-nums text-slate-500">
                    {ev.timestampIso ? new Date(ev.timestampIso).toLocaleString() : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                    {ev.email || ev.uid || "—"}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {ev.mode}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="h-3 w-3" />
                      {ev.model}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{ev.totalTokens ?? 0}</td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {formatLatency(ev.latencyMs ?? null)}
                  </td>
                  <td className="px-5 py-2.5">
                    <StatusBadge
                      label={
                        ev.status === "ok"
                          ? "Success"
                          : ev.status === "blocked"
                            ? "Blocked"
                            : "Failed"
                      }
                      variant={
                        ev.status === "ok"
                          ? "green"
                          : ev.status === "blocked"
                            ? "amber"
                            : "red"
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={data.recentEvents.length}
          page={eventsPage}
          pageSize={PAGE_SIZE}
          onPageChange={setEventsPage}
        />
      </div>
    </div>
  );
}

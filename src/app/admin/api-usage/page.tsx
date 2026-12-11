"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Component,
  Download,
  Gauge,
  RefreshCw,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import {
  downloadAdminCsv,
  fetchMetaApiUsageTelemetry,
  type ApiUsageResponse,
} from "@/lib/admin/client";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

const PAGE_SIZE = 10;

export default function ApiUsageMonitoringPage() {
  const { showToast } = useAdPilot();
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"1h" | "24h" | "7d">("24h");
  const [uidFilter, setUidFilter] = useState<string>("");
  const [callsPage, setCallsPage] = useState(1);

  const [data, setData] = useState<ApiUsageResponse>({
    calls24h: 0,
    avgLatencyMs: null,
    rateLimitHeadroomPct: null,
    errorRatePct: 0,
    byEndpoint: [],
    recentCalls: [],
    availableTenants: [],
  });

  const endpointsTableId = useId();
  const callsTableId = useId();

  const loadTelemetry = useCallback(
    async (nextRange: "1h" | "24h" | "7d", nextUid: string) => {
      setLoading(true);
      try {
        const res = await fetchMetaApiUsageTelemetry({ range: nextRange, uid: nextUid });
        setData(res);
      } catch (err) {
        showToast(
          "Failed to load Meta API usage",
          err instanceof Error ? err.message : "Unknown error",
          "warning"
        );
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetchMetaApiUsageTelemetry({ range, uid: uidFilter });
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load Meta API usage",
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
  }, [range, uidFilter, showToast]);

  const paginatedCalls = useMemo(() => {
    const start = (callsPage - 1) * PAGE_SIZE;
    return data.recentCalls.slice(start, start + PAGE_SIZE);
  }, [data.recentCalls, callsPage]);

  const handleExportCsv = () => {
    downloadAdminCsv(
      `adpilote-meta-api-usage-${range}.csv`,
      ["Endpoint", "Calls", "Avg Latency (ms)", "Error Rate (%)", "Latest HTTP", "Last Called"],
      data.byEndpoint.map((e) => [
        e.endpoint,
        e.calls,
        e.avgLatencyMs,
        e.errorRatePct,
        e.lastStatus,
        e.lastCalledAt,
      ])
    );
    showToast("Exported Meta API usage CSV", `${data.byEndpoint.length} endpoint(s).`);
  };

  const rangeLabel = range === "1h" ? "1h" : range === "7d" ? "7d" : "24h";

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Meta Marketing API Usage Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track rate-limit headroom (<code className="font-mono">X-App-Usage</code>), endpoint latency, and 4xx/5xx error rates across tenants.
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
            onClick={() => void loadTelemetry(range, uidFilter)}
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

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-slate-700">
          {(["1h", "24h", "7d"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setRange(opt);
                setCallsPage(1);
              }}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${
                range === opt
                  ? "bg-[#1456db] text-white"
                  : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              Last {opt}
            </button>
          ))}
        </div>

        {(data.availableTenants ?? []).length > 0 ? (
          <select
            aria-label="Filter by tenant user"
            value={uidFilter}
            onChange={(e) => {
              setUidFilter(e.target.value);
              setCallsPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Tenants</option>
            {(data.availableTenants ?? []).map((t) => (
              <option key={t.uid} value={t.uid}>
                {t.label}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="24h API Calls"
          value={String(data.calls24h)}
          subtitle={`Window: Last ${rangeLabel}`}
          valueColor="blue"
          icon={<Component className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Avg. Latency"
          value={data.avgLatencyMs !== null ? `${data.avgLatencyMs}ms` : "—"}
          subtitle="End-to-end Graph roundtrip"
          icon={<Gauge className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Rate Limit Headroom"
          value={
            data.rateLimitHeadroomPct !== null ? `${data.rateLimitHeadroomPct.toFixed(1)}%` : "—"
          }
          subtitle="From X-App-Usage / BUC headers"
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="4xx / 5xx Errors"
          value={`${data.errorRatePct.toFixed(2)}%`}
          subtitle={`Errors in last ${rangeLabel}`}
          icon={<AlertCircle className="h-3.5 w-3.5" />}
        />
      </div>

      {/* Endpoint Breakdown */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={endpointsTableId} className="text-base font-semibold text-slate-900 dark:text-white">
            Endpoint Breakdown ({rangeLabel})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Telemetry captured automatically on Meta sync, campaign publish, and lead retrieval calls.
          </p>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={endpointsTableId} className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Endpoint</th>
                <th className="px-3 py-3">Calls ({rangeLabel})</th>
                <th className="px-3 py-3">Avg Latency</th>
                <th className="px-3 py-3">Error Rate</th>
                <th className="px-3 py-3">Latest HTTP</th>
                <th className="px-5 py-3">Last Called</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.byEndpoint.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No Meta Marketing API calls recorded in this window.
                  </td>
                </tr>
              ) : null}
              {data.byEndpoint.map((ep) => (
                <tr key={ep.endpoint} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono text-[11.5px] font-semibold text-slate-800 dark:text-slate-200">
                    {ep.endpoint}
                  </td>
                  <td className="px-3 py-3 tabular-nums">{ep.calls}</td>
                  <td className="px-3 py-3 tabular-nums">{ep.avgLatencyMs}ms</td>
                  <td className="px-3 py-3 tabular-nums">{ep.errorRatePct.toFixed(2)}%</td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      label={String(ep.lastStatus || "ERR")}
                      variant={ep.lastStatus >= 200 && ep.lastStatus < 400 ? "green" : "red"}
                    />
                  </td>
                  <td className="px-5 py-3 tabular-nums text-slate-500">
                    {ep.lastCalledAt ? new Date(ep.lastCalledAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent API Calls */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={callsTableId} className="text-base font-semibold text-slate-900 dark:text-white">
            Recent Meta Graph API Requests
          </h2>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={callsTableId} className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">Method</th>
                <th className="px-3 py-3">Endpoint</th>
                <th className="px-3 py-3">Latency</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedCalls.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-xs text-slate-500">
                    No recent Graph API calls logged yet.
                  </td>
                </tr>
              ) : null}
              {paginatedCalls.map((call) => (
                <tr key={call.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-2.5 tabular-nums text-slate-500">
                    {call.timestampIso ? new Date(call.timestampIso).toLocaleString() : "—"}
                  </td>
                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {call.method}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {call.endpoint}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{call.latencyMs ?? 0}ms</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge
                      label={call.isError ? `Error ${call.statusCode || ""}` : `OK ${call.statusCode || 200}`}
                      variant={call.isError ? "red" : "green"}
                    />
                  </td>
                  <td className="px-5 py-2.5 text-slate-500">
                    {call.errorMessage ||
                      (typeof call.appUsagePct === "number"
                        ? `App usage: ${call.appUsagePct}%`
                        : "—")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={data.recentCalls.length}
          page={callsPage}
          pageSize={PAGE_SIZE}
          onPageChange={setCallsPage}
        />
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { fetchSystemHealth, type CoreServiceHealthRecord } from "@/lib/admin/client";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

const PAGE_SIZE = 10;

export default function SystemHealthMonitoringPage() {
  const { showToast } = useAdPilot();
  const [services, setServices] = useState<CoreServiceHealthRecord[]>([]);
  const [checkedAt, setCheckedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const tableTitleId = useId();

  const loadHealth = useCallback(
    async (notify = false) => {
      setLoading(true);
      try {
        const res = await fetchSystemHealth();
        setServices(res.services ?? []);
        setCheckedAt(res.checkedAt ?? "");
        if (notify) showToast("Health probes completed");
      } catch (err) {
        showToast(
          "Health probe failed",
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
        const res = await fetchSystemHealth();
        if (cancelled) return;
        setServices(res.services ?? []);
        setCheckedAt(res.checkedAt ?? "");
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Health probe failed",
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
  }, [showToast]);

  const paginatedServices = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return services.slice(start, start + PAGE_SIZE);
  }, [services, page]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            System Health Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live probes for Firebase Auth, Firestore, Gemini AI Analyst, Meta Graph gateway, and billing webhooks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadHealth(true)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Run Health Probes</span>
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

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id={tableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
              Core Services
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Infrastructure health checks{checkedAt ? ` · Last checked ${new Date(checkedAt).toLocaleTimeString()}` : ""}.
            </p>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={tableTitleId} className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Service</th>
                <th className="px-3 py-3">Region</th>
                <th className="px-3 py-3">Probe Latency</th>
                <th className="px-3 py-3">Detail / Throughput</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!loading && paginatedServices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    No service telemetry connected yet.
                  </td>
                </tr>
              ) : null}
              {paginatedServices.map((svc) => (
                <tr key={svc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {svc.service}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{svc.region}</td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {svc.latencyMs}ms
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {svc.queueDepth}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge
                      label={svc.status}
                      variant={svc.status === "Healthy" ? "green" : "amber"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={services.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

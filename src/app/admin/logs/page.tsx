"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, RefreshCw, Search } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import {
  downloadAdminCsv,
  fetchPlatformLogs,
  type PlatformLogRecord,
} from "@/lib/admin/client";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

const PAGE_SIZE = 10;

export default function PlatformActivityLogsPage() {
  const { securityLogs, selectedAgency, showToast } = useAdPilot();
  const [remoteLogs, setRemoteLogs] = useState<PlatformLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sinceDate, setSinceDate] = useState("");
  const [untilDate, setUntilDate] = useState("");

  const tableTitleId = useId();
  const searchId = useId();

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPlatformLogs({
        since: sinceDate,
        until: untilDate,
        limit: 500,
      });
      setRemoteLogs(list);
    } catch (err) {
      showToast(
        "Failed to load platform logs",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setLoading(false);
    }
  }, [sinceDate, untilDate, showToast]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await fetchPlatformLogs({
          since: sinceDate,
          until: untilDate,
          limit: 500,
        });
        if (!cancelled) setRemoteLogs(list);
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load platform logs",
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
  }, [sinceDate, untilDate, showToast]);

  const combinedLogs = useMemo<PlatformLogRecord[]>(() => {
    if (remoteLogs.length > 0) return remoteLogs;
    return securityLogs.map((item) => ({
      id: item.id,
      timestamp: item.timestamp,
      actor: item.actor,
      organization: selectedAgency,
      event: item.event,
      category: "workspace",
      severity: item.severity,
    }));
  }, [remoteLogs, securityLogs, selectedAgency]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedLogs.filter((l) => {
      if (severityFilter !== "all" && l.severity !== severityFilter) return false;
      if (categoryFilter !== "all" && l.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        l.event.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.organization.toLowerCase().includes(q)
      );
    });
  }, [combinedLogs, searchQuery, severityFilter, categoryFilter]);

  const paginatedEvents = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredLogs.slice(start, start + PAGE_SIZE);
  }, [filteredLogs, page]);

  const handleExportCsv = () => {
    downloadAdminCsv(
      "adpilote-platform-logs.csv",
      ["Timestamp", "Actor", "Organization", "Category", "Event", "Severity"],
      filteredLogs.map((l) => [
        l.timestamp,
        l.actor,
        l.organization,
        l.category,
        l.event,
        l.severity,
      ])
    );
    showToast("Exported platform logs CSV", `${filteredLogs.length} event(s).`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Activity Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Global super-admin audit trail across organizations, user lifecycle, billing webhooks, AI guardrails, and Meta API errors.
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
            onClick={() => void loadLogs()}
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

      {/* Search & Filters */}
      <search>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[200px] flex-1">
            <label htmlFor={searchId} className="sr-only">
              Search audit logs
            </label>
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              id={searchId}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search actor, organization, or event..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 focus:border-[#1456db] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <input
            type="date"
            aria-label="Filter logs from date"
            value={sinceDate}
            onChange={(e) => {
              setSinceDate(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />

          <input
            type="date"
            aria-label="Filter logs to date"
            value={untilDate}
            onChange={(e) => {
              setUntilDate(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Categories</option>
            <option value="admin">Admin</option>
            <option value="auth">Auth</option>
            <option value="billing">Billing</option>
            <option value="ai">AI Guardrails</option>
            <option value="meta_api">Meta API</option>
            <option value="workspace">Workspace</option>
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Severities</option>
            <option value="Info">Info</option>
            <option value="Warning">Warning</option>
            <option value="Critical">Critical</option>
          </select>
        </div>
      </search>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={tableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
            Global Audit Events
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {filteredLogs.length} recorded platform event(s).
          </p>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={tableTitleId} className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">Actor</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Event</th>
                <th className="px-5 py-3">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!loading && paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No platform activity events recorded yet.
                  </td>
                </tr>
              ) : null}
              {paginatedEvents.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">
                    {item.timestamp && item.timestamp.includes("T")
                      ? new Date(item.timestamp).toLocaleString()
                      : item.timestamp}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-200">{item.actor}</td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {item.organization}
                  </td>
                  <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {item.category}
                  </td>
                  <td className="px-3 py-3.5 text-slate-800 dark:text-slate-200">{item.event}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge label={item.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredLogs.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

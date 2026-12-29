"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Megaphone, PauseCircle, PlayCircle, Plus, RefreshCw, Search, Sparkles, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { DateRangePicker } from "@/components/DateRangePicker";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { resolveDateWindow } from "@/lib/date-range";
import { cn, formatExactINR, formatIndianNumber, formatINR, roundCurrency } from "@/lib/format";

type CampaignStatusFilter = "All Status" | "Active" | "Paused" | "Draft";

const VALID_STATUS_FILTERS: ReadonlySet<string> = new Set([
  "All Status",
  "Active",
  "Paused",
  "Draft",
]);

function CampaignsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    filteredCampaigns,
    clients,
    dateRangeSelection,
    toggleCampaignStatus,
    duplicateCampaign,
    deleteCampaign,
    syncAllAccounts,
    syncingInsights,
  } = useAdPilot();
  const resolvedDate = resolveDateWindow(dateRangeSelection);
  const rawStatusParam = searchParams.get("status") ?? "";
  const statusFilter: CampaignStatusFilter = VALID_STATUS_FILTERS.has(rawStatusParam)
    ? (rawStatusParam as CampaignStatusFilter)
    : "All Status";
  const search = searchParams.get("q") ?? "";

  const updateQueryParams = (nextStatus: CampaignStatusFilter, nextSearch: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextStatus === "All Status") {
      params.delete("status");
    } else {
      params.set("status", nextStatus);
    }
    if (nextSearch.trim()) {
      params.set("q", nextSearch);
    } else {
      params.delete("q");
    }
    const qs = params.toString();
    router.replace(qs ? `/campaigns?${qs}` : "/campaigns", { scroll: false });
  };

  const setStatusFilter = (nextStatus: CampaignStatusFilter) =>
    updateQueryParams(nextStatus, search);
  const setSearch = (nextSearch: string) => updateQueryParams(statusFilter, nextSearch);

  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    id: string;
    name: string;
    status: string;
  } | null>(null);
  const [deletingCampaign, setDeletingCampaign] = useState(false);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredCampaigns.filter((c) => {
      if (statusFilter !== "All Status" && c.status !== statusFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.id.toLowerCase().includes(q) &&
        !c.clientName.toLowerCase().includes(q) &&
        !c.objective.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filteredCampaigns, search, statusFilter]);

  const totalCampaignsVal = filteredCampaigns.length;
  const activeCount = filteredCampaigns.filter((c) => c.status === "Active").length;
  const pausedCount = filteredCampaigns.filter((c) => c.status === "Paused").length;
  const draftCount = filteredCampaigns.filter((c) => c.status === "Draft").length;
  const pausedDraftTotal = pausedCount + draftCount;
  const pausedDisplay = pausedCount;
  const draftDisplay = draftCount;

  const totalSpend = roundCurrency(filteredCampaigns.reduce((s, c) => s + c.spent, 0));
  const totalLeads = filteredCampaigns.reduce((s, c) => s + c.results, 0);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Campaign Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create, monitor, pause, duplicate, and optimize Meta advertising campaigns across all
            clients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker />
          <button
            type="button"
            disabled={syncingInsights}
            onClick={() => syncAllAccounts()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", syncingInsights && "animate-spin")} />
            <span>{syncingInsights ? "Syncing..." : "Sync Meta Now"}</span>
          </button>
          <Link
            href="/campaigns/new?mode=ai"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 text-xs font-semibold text-[#1456db] transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI CPL Campaign Builder</span>
          </Link>
          <Link
            href="/campaigns/new?mode=manual"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Campaign</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Campaigns"
          value={String(totalCampaignsVal)}
          subtitle={`Across ${clients.length} client(s)`}
          icon={<Megaphone className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Campaigns"
          value={String(activeCount)}
          badge={`${Math.round((activeCount / Math.max(totalCampaignsVal, 1)) * 100)}%`}
          badgeTone="green"
          icon={<PlayCircle className="h-4 w-4" />}
        />
        <KpiCard
          label="Paused / Draft"
          value={String(pausedDraftTotal)}
          badge={`${pausedDisplay} Paused · ${draftDisplay} Draft`}
          badgeTone="amber"
          icon={<PauseCircle className="h-4 w-4" />}
        />
        <KpiCard
          label={`Total Spend (${resolvedDate.shortLabel})`}
          value={formatExactINR(totalSpend)}
          valueColor="blue"
          badge={`${formatIndianNumber(totalLeads)} Leads`}
          badgeTone="green"
          icon={<Wallet className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              All Meta Campaigns
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter by status, objective, client, or search by campaign ID.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search campaigns..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "All Status" | "Active" | "Paused" | "Draft")
                }
                aria-label="Filter status"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option>All Status</option>
                <option>Active</option>
                <option>Paused</option>
                <option>Draft</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Campaign Name</th>
                <th className="px-3 py-3">Campaign ID</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Objective</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Budget</th>
                <th className="px-3 py-3">Spent</th>
                <th className="px-3 py-3">Results</th>
                <th className="px-3 py-3">CPL</th>
                <th className="px-3 py-3">ROAS</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visible.map((c) => {
                const roasColor =
                  c.roas >= 4
                    ? "text-emerald-600 dark:text-emerald-400"
                    : c.roas >= 3
                      ? "text-[#1456db] dark:text-blue-400"
                      : c.roas > 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-400";
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold">
                      <Link
                        href={`/campaigns/detail?id=${c.id}`}
                        className="text-[#1456db] hover:underline dark:text-blue-400"
                      >
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {c.id}
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                      {c.clientName}
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                      {c.objective}
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge label={c.status} />
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {formatINR(c.dailyBudget, Number.isInteger(c.dailyBudget) ? 0 : 2)}/day
                    </td>
                    <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                      {formatExactINR(c.spent)}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {c.results} {c.resultsUnit}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {c.cpl ? formatExactINR(c.cpl) : "—"}
                    </td>
                    <td className={`px-3 py-3.5 font-semibold tabular-nums ${roasColor}`}>
                      {c.roas ? `${c.roas.toFixed(1)}x` : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-3">
                        {c.status === "Draft" || Boolean(c.aiDraft) ? (
                          <Link
                            href={`/campaigns/new?mode=ai&draftId=${c.id}`}
                            className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                          >
                            AI Builder
                          </Link>
                        ) : null}
                        <Link
                          href={`/campaigns/edit?id=${c.id}`}
                          className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => duplicateCampaign(c.id)}
                          className="font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCampaignStatus(c.id)}
                          className="font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        >
                          {c.status === "Active" ? "Pause" : "Resume"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteTarget({
                              id: c.id,
                              name: c.name,
                              status: c.status,
                            })
                          }
                          className="font-medium text-rose-600 hover:underline dark:text-rose-400"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-5 py-8 text-center text-xs text-slate-500">
                    No Meta campaigns match your search or status filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visible.length} />
      </div>

      {confirmDeleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Delete {confirmDeleteTarget.status === "Draft" ? "Draft" : "Campaign"} &ldquo;
              {confirmDeleteTarget.name}&rdquo;?
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {confirmDeleteTarget.status === "Draft"
                ? `This removes the saved local draft (${confirmDeleteTarget.id}) along with its draft ad set and ad creative from AdPilot.`
                : `This permanently deletes campaign ${confirmDeleteTarget.id} (and its ad sets & ads) from Meta Ads Manager and AdPilot. This action cannot be undone.`}
            </p>
            {confirmDeleteTarget.status === "Active" ? (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                Warning: This campaign is currently Active on Meta.
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingCampaign}
                onClick={() => setConfirmDeleteTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCampaign}
                onClick={async () => {
                  setDeletingCampaign(true);
                  const ok = await deleteCampaign(confirmDeleteTarget.id);
                  setDeletingCampaign(false);
                  if (ok) {
                    setConfirmDeleteTarget(null);
                  }
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingCampaign
                  ? "Deleting..."
                  : confirmDeleteTarget.status === "Draft"
                    ? "Confirm Delete Draft"
                    : "Confirm Delete Campaign"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function CampaignsPage() {
  return (
    <Suspense fallback={null}>
      <CampaignsPageContent />
    </Suspense>
  );
}

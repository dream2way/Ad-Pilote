"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Eye, EyeOff, Plus, PlusCircle, Search, Trash2, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { AddFundModal } from "@/components/AddFundModal";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { cn, formatAccountFundSummary } from "@/lib/format";
import type { MetaAdAccount, PermissionHealth } from "@/lib/types";

type VisibilityFilter = "visible" | "hidden" | "all";

export default function AdAccountsPage() {
  const {
    adAccounts,
    clients,
    selectedClientId,
    selectedAccountId,
    syncAdAccount,
    reconnectAdAccount,
    disconnectAdAccount,
    toggleAdAccountHidden,
    deleteAdAccount,
  } = useAdPilot();
  const [search, setSearch] = useState("");
  const [healthFilter, setHealthFilter] = useState<"All Status" | PermissionHealth>("All Status");
  const [visibility, setVisibility] = useState<VisibilityFilter>("visible");
  const [deleteTarget, setDeleteTarget] = useState<MetaAdAccount | null>(null);
  const [addFundTarget, setAddFundTarget] = useState<MetaAdAccount | null>(null);

  const hiddenClientIds = useMemo(
    () => new Set(clients.filter((c) => c.hidden).map((c) => c.id)),
    [clients]
  );

  const scopedAccounts = useMemo(() => {
    return adAccounts.filter((acc) => {
      if (selectedClientId === "all" && hiddenClientIds.has(acc.clientId)) return false;
      if (selectedClientId !== "all" && acc.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && acc.id !== selectedAccountId) return false;
      return true;
    });
  }, [adAccounts, hiddenClientIds, selectedClientId, selectedAccountId]);

  const visibleCount = scopedAccounts.filter((a) => !a.hidden).length;
  const hiddenCount = scopedAccounts.filter((a) => Boolean(a.hidden)).length;

  const visibleAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedAccounts.filter((acc) => {
      if (visibility === "visible" && acc.hidden) return false;
      if (visibility === "hidden" && !acc.hidden) return false;
      if (healthFilter !== "All Status" && acc.permissionStatus !== healthFilter) return false;
      if (
        q &&
        !acc.name.toLowerCase().includes(q) &&
        !acc.id.toLowerCase().includes(q) &&
        !acc.businessPortfolio.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [scopedAccounts, visibility, search, healthFilter]);

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Security Note: OAuth access tokens are encrypted server-side and never displayed in the UI." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Connected Meta Accounts
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor synchronization status, permissions, and account health across all linked Meta
            ad accounts.
          </p>
        </div>

        <Link
          href="/integrations/connect"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Connect New Account</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Meta Ad Accounts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multi-account synchronization and permission diagnostics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              {(
                [
                  { id: "visible", label: `Visible (${visibleCount})` },
                  { id: "hidden", label: `Hidden (${hiddenCount})` },
                  { id: "all", label: `All (${scopedAccounts.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVisibility(tab.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition",
                    visibility === tab.id
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                      : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search accounts or ID..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={healthFilter}
                onChange={(e) =>
                  setHealthFilter(e.target.value as "All Status" | PermissionHealth)
                }
                aria-label="Filter account status"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option>All Status</option>
                <option>Healthy</option>
                <option>Permission Warning</option>
                <option>Auth Expired</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Business Portfolio</th>
                <th className="px-3 py-3">Ad Account Name</th>
                <th className="px-3 py-3">Ad Account ID</th>
                <th className="px-3 py-3">Currency</th>
                <th className="px-3 py-3">Ads Fund / Balance</th>
                <th className="px-3 py-3">Timezone</th>
                <th className="px-3 py-3">Last Sync</th>
                <th className="px-3 py-3">Permission Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleAccounts.map((acc) => {
                const fund = formatAccountFundSummary(acc);
                const fundColor =
                  fund.tone === "emerald"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : fund.tone === "rose"
                      ? "text-rose-600 dark:text-rose-400"
                      : fund.tone === "amber"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-700 dark:text-slate-300";
                return (
                <tr
                  key={acc.id}
                  className={cn(
                    "hover:bg-slate-50/70 dark:hover:bg-slate-800/40",
                    acc.hidden && "opacity-75"
                  )}
                >
                  <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                    {acc.businessPortfolio}
                  </td>
                  <td className="px-3 py-3.5 font-semibold">
                    <Link
                      href={`/ad-accounts/detail?id=${acc.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {acc.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {acc.id}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{acc.currency}</td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className={cn("font-semibold tabular-nums", fundColor)}>
                        {fund.primary}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAddFundTarget(acc)}
                        title="Add funds to this Meta Ad Account"
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50/70 px-2 py-0.5 text-[10.5px] font-semibold text-[#1456db] transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/70"
                      >
                        <PlusCircle className="h-3 w-3" />
                        <span>Add Fund</span>
                      </button>
                    </div>
                    {fund.secondary ? (
                      <div className="mt-0.5 max-w-[200px] truncate text-[10.5px] text-slate-400 dark:text-slate-500">
                        {fund.secondary}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{acc.timezone}</td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">{acc.lastSync}</td>
                  <td className="px-3 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge label={acc.permissionStatus} />
                      {acc.hidden ? <StatusBadge label="Hidden" /> : null}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {acc.permissionStatus === "Healthy" ? (
                        <button
                          type="button"
                          onClick={() => syncAdAccount(acc.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          Sync Now
                        </button>
                      ) : acc.permissionStatus === "Auth Expired" ? (
                        <Link
                          href="/integrations/connect"
                          className="rounded-lg bg-[#1456db] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                        >
                          Reconnect
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => reconnectAdAccount(acc.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          Reconnect
                        </button>
                      )}
                      {acc.permissionStatus === "Healthy" ? (
                        <button
                          type="button"
                          onClick={() => disconnectAdAccount(acc.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-700 transition hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-400"
                        >
                          Disconnect
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => toggleAdAccountHidden(acc.id)}
                        title={acc.hidden ? "Unhide ad account" : "Hide ad account"}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {acc.hidden ? (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Unhide</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Hide</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(acc)}
                        title="Delete ad account"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
              {visibleAccounts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-xs text-slate-500">
                    {visibility === "hidden"
                      ? "No hidden Meta ad accounts."
                      : "No Meta ad accounts match your filter."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleAccounts.length} />
      </div>

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Delete Meta Ad Account?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to permanently remove{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {deleteTarget.name}
                  </strong>{" "}
                  (<span className="font-mono">{deleteTarget.id}</span>)? This deletes its synced
                  campaigns, ad sets, ads, and daily trends from your workspace (it will not delete
                  anything inside Meta Ads Manager).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              {!deleteTarget.hidden ? (
                <button
                  type="button"
                  onClick={() => {
                    toggleAdAccountHidden(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Hide Instead
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  deleteAdAccount(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <AddFundModal account={addFundTarget} onClose={() => setAddFundTarget(null)} />
    </div>
  );
}

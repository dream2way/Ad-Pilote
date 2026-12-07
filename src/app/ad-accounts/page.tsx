"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Plus, Search } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { PermissionHealth } from "@/lib/types";

export default function AdAccountsPage() {
  const { filteredAccounts, syncAdAccount, reconnectAdAccount, disconnectAdAccount } = useAdPilot();
  const [search, setSearch] = useState("");
  const [healthFilter, setHealthFilter] = useState<"All Status" | PermissionHealth>("All Status");

  const visibleAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredAccounts.filter((acc) => {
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
  }, [filteredAccounts, search, healthFilter]);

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
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Business Portfolio</th>
                <th className="px-3 py-3">Ad Account Name</th>
                <th className="px-3 py-3">Ad Account ID</th>
                <th className="px-3 py-3">Currency</th>
                <th className="px-3 py-3">Timezone</th>
                <th className="px-3 py-3">Last Sync</th>
                <th className="px-3 py-3">Permission Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleAccounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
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
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{acc.timezone}</td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">{acc.lastSync}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={acc.permissionStatus} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2.5">
                      {acc.permissionStatus === "Healthy" ? (
                        <button
                          type="button"
                          onClick={() => syncAdAccount(acc.id)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          Sync Now
                        </button>
                      ) : acc.permissionStatus === "Auth Expired" ? (
                        <Link
                          href="/integrations/connect"
                          className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                        >
                          Reconnect
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => reconnectAdAccount(acc.id)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          Reconnect
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => disconnectAdAccount(acc.id)}
                        className="text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
                      >
                        Disconnect
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500">
                    No Meta ad accounts match your filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleAccounts.length} />
      </div>
    </div>
  );
}

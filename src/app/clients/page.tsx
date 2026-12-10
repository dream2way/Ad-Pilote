"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderSearch,
  Search,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { cn, formatExactINR } from "@/lib/format";
import type { Client } from "@/lib/types";

type VisibilityFilter = "visible" | "hidden" | "all";

export default function ClientsOverviewPage() {
  const { clients, toggleClientHidden, deleteClient } = useAdPilot();
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState<VisibilityFilter>("visible");
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);

  const visibleClientsCount = clients.filter((c) => !c.hidden).length;
  const hiddenClientsCount = clients.filter((c) => Boolean(c.hidden)).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (visibility === "visible" && c.hidden) return false;
      if (visibility === "hidden" && !c.hidden) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.legalName.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [clients, search, visibility]);

  const activeClientsList = clients.filter((c) => !c.hidden);
  const totalSpend = activeClientsList.reduce((s, c) => s + c.totalSpend, 0);
  const activeCount = activeClientsList.filter((c) => c.status === "Active").length;
  const alertCount = activeClientsList.filter((c) => c.status !== "Active").length;

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Clients Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage agency client workspaces, assigned Meta ad accounts, and isolated performance.
          </p>
        </div>

        <Link
          href="/clients/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Add New Client</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Clients"
          value={String(visibleClientsCount)}
          subtitle={hiddenClientsCount > 0 ? `${hiddenClientsCount} hidden` : "Agency roster"}
          icon={<Briefcase className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Clients"
          value={String(activeCount)}
          subtitle="Running Meta ads"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Clients with Alerts"
          value={String(alertCount)}
          subtitle="Needs attention"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <KpiCard
          label="Total Client Spend"
          value={formatExactINR(totalSpend)}
          valueColor="blue"
          subtitle="Last 30 days"
          icon={<Wallet className="h-4 w-4" />}
        />
      </div>

      {/* Client Roster Table Card */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Client Roster
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each client maintains an isolated workspace and dedicated Meta ad account mapping.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              {(
                [
                  { id: "visible", label: `Visible (${visibleClientsCount})` },
                  { id: "hidden", label: `Hidden (${hiddenClientsCount})` },
                  { id: "all", label: `All (${clients.length})` },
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

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search clients..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Client Name</th>
                <th className="px-3 py-3">Company</th>
                <th className="px-3 py-3">Contact Person</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Ad Accounts</th>
                <th className="px-3 py-3">Total Spend</th>
                <th className="px-3 py-3">Total Leads</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((client) => (
                <tr
                  key={client.id}
                  className={cn(
                    "transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40",
                    client.hidden && "opacity-75"
                  )}
                >
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/clients/detail?id=${client.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {client.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {client.legalName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-200">
                    {client.contactPerson}
                  </td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">{client.email}</td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {client.adAccountsCount}
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(client.totalSpend)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {client.totalLeads}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={client.hidden ? "Hidden" : client.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/clients/workspace?id=${client.id}`}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#1456db] transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleClientHidden(client.id)}
                        title={client.hidden ? "Unhide client" : "Hide client"}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {client.hidden ? (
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
                        onClick={() => setDeleteTarget(client)}
                        title="Delete client"
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-xs text-slate-500">
                    {search.trim() ? (
                      <>
                        No clients matched &ldquo;{search}&rdquo;.{" "}
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          className="font-semibold text-[#1456db] hover:underline"
                        >
                          Clear filter
                        </button>
                      </>
                    ) : visibility === "hidden" ? (
                      "No hidden clients."
                    ) : (
                      "No visible clients."
                    )}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={filtered.length} />
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <FolderSearch className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            {clients.length === 0 ? "No client workspaces yet" : "No clients match filter"}
          </h3>
          <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
            Add a new client workspace to isolate Meta ad accounts, leads, and reports.
          </p>
          <Link
            href="/clients/new"
            className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Add New Client
          </Link>
        </div>
      ) : null}
      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Delete Client Workspace?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to permanently delete{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {deleteTarget.name}
                  </strong>
                  ? This will remove its linked ad accounts ({deleteTarget.adAccountsCount}),
                  campaigns, leads, and reports from your workspace.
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
                    toggleClientHidden(deleteTarget.id);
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
                  deleteClient(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete Client
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

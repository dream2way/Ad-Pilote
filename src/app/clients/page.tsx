"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FolderSearch,
  RefreshCw,
  Search,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatINR } from "@/lib/format";

export default function ClientsOverviewPage() {
  const { clients, showToast } = useAdPilot();
  const [search, setSearch] = useState("");
  const [syncRetried, setSyncRetried] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.legalName.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const totalSpend = clients.reduce((s, c) => s + c.totalSpend, 0);
  const activeCount = clients.filter((c) => c.status === "Active").length + 9; // matches 12 active agency roster with 4 highlighted sample workspaces
  const alertCount = clients.filter((c) => c.status !== "Active").length + 1;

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
          value={String(clients.length + 10)}
          subtitle="Agency roster"
          icon={<Briefcase className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Clients"
          value={String(activeCount)}
          badge="+2 this month"
          badgeTone="green"
          subtitle="Running Meta ads"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Clients with Alerts"
          value={String(alertCount)}
          badge="CPL +18%"
          badgeTone="amber"
          subtitle="Needs attention"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <KpiCard
          label="Total Client Spend"
          value={formatINR(totalSpend)}
          valueColor="blue"
          badge="+12.4%"
          badgeTone="green"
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
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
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
                <th className="px-5 py-3 text-right">Workspace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((client) => (
                <tr
                  key={client.id}
                  className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/clients/${client.id}`}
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
                    {formatINR(client.totalSpend)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {client.totalLeads}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={client.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/clients/${client.id}/workspace`}
                      className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-xs text-slate-500">
                    No clients matched &ldquo;{search}&rdquo;.{" "}
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="font-semibold text-[#1456db] hover:underline"
                    >
                      Clear filter
                    </button>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={filtered.length} />
      </div>

      {/* Prototype State Callouts (Matching Clients Overview Mockup) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <FolderSearch className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            No clients match filter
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

        <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900/60 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-rose-700 dark:text-rose-400">
            {syncRetried ? "Meta Portfolio Sync Restored" : "Meta Portfolio Sync Delayed"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            {syncRetried
              ? "ABC Electronics client ad account spend refreshed in Prototype Mode."
              : "Unable to refresh client ad account spend for ABC Electronics."}
          </p>
          <button
            type="button"
            onClick={() => {
              setSyncRetried(true);
              showToast("Meta Portfolio synced", "Refreshed ad spend metrics for ABC Electronics.");
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    </div>
  );
}

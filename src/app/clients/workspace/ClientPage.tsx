"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Contact, Plus } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatExactINR } from "@/lib/format";

export default function ClientWorkspaceDashboardPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { clients, campaigns } = useAdPilot();

  const client = clients.find((c) => c.id === id) ?? clients[0];

  if (!client) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No client workspace found.{" "}
        <Link href="/clients" className="font-semibold text-[#1456db] hover:underline">
          Back to Clients
        </Link>
      </div>
    );
  }

  const clientCampaigns = campaigns.filter((c) => c.clientId === client.id);

  return (
    <div className="space-y-5">
      <PrototypeBanner
        message={`Client Workspace Isolation: Showing demonstration data scoped exclusively to ${client.name}.`}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {client.name} — Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Dedicated performance, campaigns, and leads isolated for {client.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/clients/detail?id=${client.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Contact className="h-3.5 w-3.5" />
            <span>Client Profile</span>
          </Link>
          <Link
            href="/campaigns/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Campaign</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={`${client.name.split(" ")[0]} Ad Spend`}
          value={formatExactINR(client.totalSpend)}
          valueColor="blue"
          badge="+14.2%"
          badgeTone="green"
        />
        <KpiCard
          label={`${client.name.split(" ")[0]} Leads`}
          value={String(client.totalLeads)}
          badge="+21.0%"
          badgeTone="green"
        />
        <KpiCard
          label={`${client.name.split(" ")[0]} Blended CPL`}
          value={client.blendedCpl ? formatExactINR(client.blendedCpl) : "—"}
          badge="-8.4%"
          badgeTone="green"
        />
        <KpiCard
          label={`${client.name.split(" ")[0]} ROAS`}
          value={`${client.roas.toFixed(1)}x`}
          badge="+0.5x"
          badgeTone="green"
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {client.name} Active Campaigns
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Campaigns running in {client.name} workspace.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Campaign</th>
                <th className="px-3 py-3">Objective</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Spend</th>
                <th className="px-3 py-3">Leads</th>
                <th className="px-3 py-3">CPL</th>
                <th className="px-5 py-3 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {clientCampaigns.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link href={`/campaigns/detail?id=${c.id}`} className="hover:text-[#1456db] hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{c.objective}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={c.status} />
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(c.spent)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {c.results}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {c.cpl ? formatExactINR(c.cpl) : "—"}
                  </td>
                  <td
                    className={`px-5 py-3.5 text-right font-semibold tabular-nums ${
                      c.roas >= 4.2
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-[#1456db] dark:text-blue-400"
                    }`}
                  >
                    {c.roas.toFixed(1)}x
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar total={clientCampaigns.length} />
      </div>
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Coins, Columns3, UserPlus, Users } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { LeadsSubNav } from "@/components/LeadsSubNav";

export default function LeadsOverviewPage() {
  const { filteredLeads } = useAdPilot();
  const recentLeads = filteredLeads.slice(0, 3);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Leads / CRM Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track Facebook &amp; Instagram Instant Form leads from capture through conversion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/leads/kanban"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>Kanban Board</span>
          </Link>
          <Link
            href="/leads/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add New Lead</span>
          </Link>
        </div>
      </div>

      <LeadsSubNav active="overview" />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Leads"
          value="1,482"
          valueColor="blue"
          badge="+18.6%"
          badgeTone="green"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="New / Uncontacted"
          value="164"
          badge="Avg 18m wait"
          badgeTone="amber"
        />
        <KpiCard
          label="Qualified Leads"
          value="412"
          badge="27.8% rate"
          badgeTone="green"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Converted"
          value="248"
          badge="16.7% close"
          badgeTone="green"
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent Meta Leads
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Latest submissions synced from Facebook &amp; Instagram Lead Forms.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Lead Name</th>
                <th className="px-3 py-3">Phone</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Campaign</th>
                <th className="px-3 py-3">Assigned To</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentLeads.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {lead.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {lead.phone}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {lead.clientName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {lead.campaignName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {lead.assignedTo}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={lead.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Open Profile
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar total={recentLeads.length} />
      </div>
    </div>
  );
}

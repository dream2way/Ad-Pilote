"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { LeadsSubNav } from "@/components/LeadsSubNav";

export default function LeadAssignmentPage() {
  const { filteredLeads, teamMembers, assignLead } = useAdPilot();
  const [selections, setSelections] = useState<Record<string, string>>({});

  const rows = filteredLeads;
  const memberNames = Array.from(
    new Set([
      ...teamMembers.map((m) => m.name),
      "Ananya Rao",
      "Rohan Verma",
      "Priya Nair",
      "Kabir Mehta",
    ])
  );

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lead Assignment &amp; Routing
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Assign incoming Meta Instant Form leads to agency sales representatives.
          </p>
        </div>

        <Link
          href="/leads"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Leads Overview</span>
        </Link>
      </div>

      <LeadsSubNav active="assign" />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Unassigned &amp; Routed Leads
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bulk assign leads to team members.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Lead Name</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Campaign</th>
                <th className="px-3 py-3">Captured</th>
                <th className="px-3 py-3">Assign To</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((lead) => {
                const chosen = selections[lead.id] ?? lead.assignedTo;
                const options = Array.from(
                  new Set(["Unassigned", ...memberNames, ...(chosen ? [chosen] : [])])
                );
                return (
                  <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold">
                      <Link
                        href={`/leads/detail?id=${lead.id}`}
                        className="text-[#1456db] hover:underline dark:text-blue-400"
                      >
                        {lead.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                      {lead.clientName}
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                      {lead.campaignName}
                    </td>
                    <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">
                      {lead.capturedAgo}
                    </td>
                    <td className="px-3 py-3.5">
                      <select
                        value={chosen}
                        onChange={(e) =>
                          setSelections((prev) => ({ ...prev, [lead.id]: e.target.value }))
                        }
                        aria-label={`Assign ${lead.name}`}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        {options.map((member) => (
                          <option key={member} value={member}>
                            {member}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => assignLead(lead.id, chosen)}
                        className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                      >
                        Assign
                      </button>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No leads to assign for the selected client.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={rows.length} />
      </div>
    </div>
  );
}

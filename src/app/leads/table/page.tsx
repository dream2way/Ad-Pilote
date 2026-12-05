"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Columns3, Download, Search } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { LeadsSubNav } from "@/components/LeadsSubNav";
import { downloadCSV } from "@/lib/format";
import type { LeadStage } from "@/lib/types";

export default function LeadManagementTablePage() {
  const { filteredLeads, showToast } = useAdPilot();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"All Stages" | LeadStage>("All Stages");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredLeads.filter((l) => {
      if (stageFilter !== "All Stages" && l.status !== stageFilter) return false;
      if (
        q &&
        !l.name.toLowerCase().includes(q) &&
        !l.phone.includes(q) &&
        !l.email.toLowerCase().includes(q) &&
        !l.clientName.toLowerCase().includes(q) &&
        !l.campaignName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filteredLeads, search, stageFilter]);

  const handleExport = () => {
    downloadCSV(
      "adpilote-crm-leads.csv",
      ["Lead Name", "Phone", "Email", "Source", "Client", "Campaign", "Assigned", "Status"],
      visible.map((l) => [
        l.name,
        l.phone,
        l.email,
        l.source,
        l.clientName,
        l.campaignName,
        l.assignedTo,
        l.status,
      ])
    );
    showToast("Leads CSV exported", `Exported ${visible.length} leads.`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lead Management Table
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, filter, assign, export, and update statuses for all captured Meta leads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/leads/kanban"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>Kanban View</span>
          </Link>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Leads CSV</span>
          </button>
        </div>
      </div>

      <LeadsSubNav active="table" />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              All CRM Leads
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Full lead directory with source attribution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56 sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search leads, phone, campaign..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as "All Stages" | LeadStage)}
                aria-label="Filter by lead stage"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All Stages">All Stages</option>
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Interested">Interested</option>
                <option value="Qualified">Qualified</option>
                <option value="Converted">Converted</option>
                <option value="Lost">Lost</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Lead Name</th>
                <th className="px-3 py-3">Phone</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Source</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Campaign</th>
                <th className="px-3 py-3">Assigned</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visible.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/leads/detail?id=${lead.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {lead.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {lead.phone}
                  </td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">{lead.email}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{lead.source}</td>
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
                      href={`/leads/detail?id=${lead.id}`}
                      className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-xs text-slate-500">
                    No leads match your current search or stage filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visible.length} />
      </div>
    </div>
  );
}

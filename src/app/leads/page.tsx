"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Coins, Columns3, MessageSquare, UserPlus, Users } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { LeadsSubNav } from "@/components/LeadsSubNav";
import { formatIndianNumber } from "@/lib/format";

export default function LeadsOverviewPage() {
  const {
    filteredLeads,
    filteredCampaigns,
    clients,
    selectedClientId,
    integrationSettings,
    showToast,
  } = useAdPilot();
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const recentLeads = filteredLeads.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const newCount = filteredLeads.filter((l) => l.status === "New").length;
  const qualifiedCount = filteredLeads.filter((l) => l.status === "Qualified").length;
  const convertedCount = filteredLeads.filter((l) => l.status === "Converted").length;

  const totalLeadsDisplay = filteredLeads.length;
  const newDisplay = newCount;
  const qualifiedDisplay = qualifiedCount;
  const convertedDisplay = convertedCount;

  const qualifiedRate = `${((qualifiedDisplay / Math.max(totalLeadsDisplay, 1)) * 100).toFixed(1)}% rate`;
  const closeRate = `${((convertedDisplay / Math.max(totalLeadsDisplay, 1)) * 100).toFixed(1)}% close`;

  const handleSendWhatsAppSummary = () => {
    const targetClient =
      (selectedClientId !== "all"
        ? clients.find((c) => c.id === selectedClientId)
        : undefined) ?? clients.find((c) => !c.hidden);
    const rawPhone =
      integrationSettings.whatsappAlerts?.recipientPhone?.trim() ||
      targetClient?.phone?.trim() ||
      "";
    const digits = rawPhone.replace(/\D/g, "");
    const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;

    if (!normalizedPhone) {
      showToast(
        "Add Client WhatsApp Number",
        "Set a phone number under Notification Settings → Automatic Client WhatsApp Lead Alerts.",
        "warning"
      );
      return;
    }

    const totalCampaignLeads = filteredCampaigns.reduce((s, c) => s + c.results, 0);
    const displayCount = Math.max(totalLeadsDisplay, totalCampaignLeads);
    const latestLead = filteredLeads[0];
    const lines = [
      `Hi ${targetClient?.name || "Client"},`,
      `Lead Update: ${displayCount} lead${displayCount === 1 ? "" : "s"} received so far.`,
      ...(latestLead
        ? [
            `Latest Lead:`,
            `Name: ${latestLead.name}`,
            `Phone: ${latestLead.phone || "N/A"}`,
            `Campaign: ${latestLead.campaignName}`,
          ]
        : []),
    ];
    window.open(
      `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(lines.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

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
          <button
            type="button"
            onClick={handleSendWhatsAppSummary}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Notify Client on WhatsApp</span>
          </button>
          <Link
            href="/settings/notifications"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <span>24/7 Auto Alerts</span>
          </Link>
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
          value={formatIndianNumber(totalLeadsDisplay)}
          valueColor="blue"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="New / Uncontacted"
          value={formatIndianNumber(newDisplay)}
          icon={<UserPlus className="h-4 w-4" />}
        />
        <KpiCard
          label="Qualified Leads"
          value={formatIndianNumber(qualifiedDisplay)}
          badge={qualifiedRate}
          badgeTone="green"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Converted"
          value={formatIndianNumber(convertedDisplay)}
          badge={closeRate}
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
                      href={`/leads/detail?id=${lead.id}`}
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
                      href={`/leads/detail?id=${lead.id}`}
                      className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Open Profile
                    </Link>
                  </td>
                </tr>
              ))}
              {recentLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No leads recorded for the selected client.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredLeads.length}
          page={currentPage}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

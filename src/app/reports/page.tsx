"use client";

import React, { useState } from "react";
import { Download, FileBarChart2, Plus } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { downloadCSV } from "@/lib/format";

export default function ReportsPage() {
  const { clients, campaigns, showToast } = useAdPilot();
  const [selectedClient, setSelectedClient] = useState("All Clients");
  const [reportCadence, setReportCadence] = useState("Monthly Executive Summary");

  const savedReports = [
    { id: "rep-1", name: "Dream2Way Nov 2026 Agency Summary", scope: "All Clients", generated: "Dec 01, 2026", format: "CSV" },
    { id: "rep-2", name: "SKV Mattress Lead Gen Deep Dive", scope: "SKV Mattress", generated: "Nov 28, 2026", format: "CSV" },
    { id: "rep-3", name: "ABC Electronics CPL Guardrail Audit", scope: "ABC Electronics", generated: "Nov 25, 2026", format: "CSV" },
  ];

  const handleGenerate = () => {
    const scopeCampaigns =
      selectedClient === "All Clients"
        ? campaigns
        : campaigns.filter((c) => c.clientName === selectedClient);
    downloadCSV(
      `adpilote-${selectedClient.toLowerCase().replace(/\s+/g, "-")}-report.csv`,
      ["Campaign", "Client", "Objective", "Status", "Spend (INR)", "Results", "CPL", "ROAS"],
      scopeCampaigns.map((c) => [
        c.name,
        c.clientName,
        c.objective,
        c.status,
        c.spent,
        c.results,
        c.cpl,
        `${c.roas}x`,
      ])
    );
    showToast("Report generated", `${reportCadence} exported for ${selectedClient}.`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Client Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Generate and export white-labeled Meta advertising performance reports for clients.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Generate Report</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Client Scope
          </label>
          <select
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option>All Clients</option>
            {clients.map((c) => (
              <option key={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Report Template
          </label>
          <select
            value={reportCadence}
            onChange={(e) => setReportCadence(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option>Monthly Executive Summary</option>
            <option>Weekly CPL &amp; ROAS Breakdown</option>
            <option>Creative Fatigue &amp; Placement Audit</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download CSV Snapshot</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent Scheduled &amp; Exported Reports
          </h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {savedReports.map((rep) => (
            <div key={rep.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
                  <FileBarChart2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{rep.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {rep.scope} · Generated {rep.generated}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge label="Ready" />
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                >
                  Download
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { resolveDateWindow } from "@/lib/date-range";
import type { GeneratedReport } from "@/lib/types";

const REPORT_TYPES: Array<{ label: string; type: GeneratedReport["type"] }> = [
  { label: "Monthly Performance Report", type: "Monthly" },
  { label: "Weekly Lead Audit", type: "Weekly" },
  { label: "Executive ROAS Summary", type: "Executive" },
  { label: "Creative & Placement Breakdown", type: "Creative" },
];

const FORMAT_OPTIONS: Array<{ label: string; value: GeneratedReport["format"] }> = [
  { label: "PDF (White-background Branded)", value: "PDF" },
  { label: "CSV (Raw Metrics)", value: "CSV" },
  { label: "Excel (.xlsx)", value: "Excel (.xlsx)" },
];

export default function CreateReportPage() {
  const router = useRouter();
  const { clients, selectedClientId, addGeneratedReport } = useAdPilot();

  const defaultClientName =
    selectedClientId !== "all"
      ? clients.find((c) => c.id === selectedClientId)?.name ?? clients[0]?.name ?? "All Clients"
      : clients[0]?.name ?? "All Clients";

  const [reportTypeLabel, setReportTypeLabel] = useState("Monthly Performance Report");
  const [clientScope, setClientScope] = useState(defaultClientName);
  const [dateRange, setDateRange] = useState("Last 30 Days");
  const [formatLabel, setFormatLabel] = useState("PDF (White-background Branded)");

  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedType =
      REPORT_TYPES.find((r) => r.label === reportTypeLabel)?.type ?? "Monthly";
    const matchedFormat =
      FORMAT_OPTIONS.find((f) => f.label === formatLabel)?.value ?? "PDF";
    const matchedClient = clients.find((c) => c.name === clientScope);

    const resolvedWindow =
      dateRange === "Last 30 Days"
        ? resolveDateWindow({ preset: "last_30d" }).label
        : dateRange === "Last 7 Days"
          ? resolveDateWindow({ preset: "last_7d" }).label
          : dateRange === "This Month"
            ? resolveDateWindow({ preset: "this_month" }).label
            : dateRange === "Last Month"
              ? resolveDateWindow({ preset: "last_month" }).label
              : resolveDateWindow({ preset: "last_90d" }).label;

    const created = addGeneratedReport({
      title: `${clientScope} — ${reportTypeLabel}`,
      type: matchedType,
      clientId: matchedClient?.id ?? "all",
      clientName: clientScope,
      dateRange: resolvedWindow,
      format: matchedFormat,
    });
    router.push(`/reports/preview?reportId=${created.id}`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create Report Wizard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select report type, client scope, metrics, and export format.
          </p>
        </div>

        <Link
          href="/reports"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Reports</span>
        </Link>
      </div>

      <form
        onSubmit={handlePreview}
        className="max-w-3xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Report Type
            </label>
            <select
              value={reportTypeLabel}
              onChange={(e) => setReportTypeLabel(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.label} value={rt.label}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Client Scope
            </label>
            <select
              value={clientScope}
              onChange={(e) => setClientScope(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
              <option value="All Clients">All Clients</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Date Range
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>Last 30 Days</option>
              <option>Last 7 Days</option>
              <option>This Month</option>
              <option>Last Month</option>
              <option>Last 90 Days</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Export Format
            </label>
            <select
              value={formatLabel}
              onChange={(e) => setFormatLabel(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {FORMAT_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Report</span>
          </button>
        </div>
      </form>
    </div>
  );
}

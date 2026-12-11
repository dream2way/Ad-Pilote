"use client";

import React, { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { ScheduledReport } from "@/lib/types";

function computeNextRunDate(frequency: string): string {
  const now = new Date();
  const target = new Date(now);
  if (frequency.includes("1st")) {
    target.setMonth(target.getMonth() + 1, 1);
  } else {
    const targetDay = frequency.toLowerCase().includes("friday") ? 5 : 1;
    const diff = (targetDay - now.getDay() + 7) % 7 || 7;
    target.setDate(now.getDate() + diff);
  }
  return target.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ScheduledReportsPage() {
  const {
    scheduledReports,
    clients,
    selectedClientId,
    addScheduledReport,
    toggleScheduledReportStatus,
  } = useAdPilot();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "all");
  const [frequency, setFrequency] = useState("Every Monday 09:00");
  const [recipients, setRecipients] = useState(clients[0]?.email ?? "");
  const [format, setFormat] = useState<ScheduledReport["format"]>("PDF");

  const effectiveClientId =
    clients.some((c) => c.id === clientId) ? clientId : (clients[0]?.id ?? "all");

  const visibleSchedules = useMemo(() => {
    if (selectedClientId === "all") return scheduledReports;
    return scheduledReports.filter((s) => s.clientId === selectedClientId);
  }, [scheduledReports, selectedClientId]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !recipients.trim()) return;
    const client = clients.find((c) => c.id === effectiveClientId) ?? clients[0];
    addScheduledReport({
      name: name.trim(),
      clientId: client?.id ?? "all",
      clientName: client?.name ?? "All Clients",
      frequency,
      recipients: recipients.trim(),
      format,
      nextRun: computeNextRunDate(frequency),
    });
    setName("");
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Scheduled Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Automate recurring weekly and monthly PDF/Excel report delivery to clients.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const firstClient = clients[0];
            if (firstClient && !clients.some((c) => c.id === clientId)) {
              setClientId(firstClient.id);
              if (!recipients.trim()) setRecipients(firstClient.email);
            }
            setModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Schedule</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Active Report Schedules
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automated email delivery rules.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Schedule Name</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Frequency</th>
                <th className="px-3 py-3">Recipients</th>
                <th className="px-3 py-3">Format</th>
                <th className="px-3 py-3">Next Run</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleSchedules.map((sched) => (
                <tr key={sched.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {sched.name}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {sched.clientName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {sched.frequency}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {sched.recipients}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {sched.format}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {sched.nextRun}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleScheduledReportStatus(sched.id)}
                      title="Click to pause/resume schedule"
                      className="cursor-pointer transition hover:opacity-80"
                    >
                      <StatusBadge label={sched.status} />
                    </button>
                  </td>
                </tr>
              ))}
              {visibleSchedules.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No report schedules configured for the selected client.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleSchedules.length} />
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                New Automated Report Schedule
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Schedule Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Weekly Performance Report"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Client
                  </label>
                  <select
                    value={effectiveClientId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setClientId(nextId);
                      const matched = clients.find((c) => c.id === nextId);
                      if (matched) setRecipients(matched.email);
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {clients.length === 0 ? <option value="all">All Clients</option> : null}
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Format
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ScheduledReport["format"])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="PDF">PDF</option>
                    <option value="Excel">Excel</option>
                    <option value="CSV">CSV</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Frequency
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option>Every Monday 09:00</option>
                  <option>1st of every month</option>
                  <option>Every Friday 18:00</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Recipients *
                </label>
                <input
                  required
                  type="email"
                  value={recipients}
                  onChange={(e) => setRecipients(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Save Schedule
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

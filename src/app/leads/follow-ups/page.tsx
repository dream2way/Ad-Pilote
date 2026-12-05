"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { LeadsSubNav } from "@/components/LeadsSubNav";
import type { LeadFollowUp } from "@/lib/types";

const QUICK_SLOTS = [
  "Dec 3, 11:00 IST",
  "Dec 3, 16:00 IST",
  "Dec 4, 10:30 IST",
];

export default function LeadFollowUpsPage() {
  const { followUps, clients, selectedClientId, completeFollowUp, rescheduleFollowUp } =
    useAdPilot();
  const [rescheduleTarget, setRescheduleTarget] = useState<LeadFollowUp | null>(null);
  const [newSlot, setNewSlot] = useState("Dec 3, 11:00 IST");

  const visibleFollowUps = useMemo(() => {
    if (selectedClientId === "all") return followUps;
    const clientName = clients.find((c) => c.id === selectedClientId)?.name;
    if (!clientName) return followUps;
    return followUps.filter((f) => f.clientName === clientName);
  }, [followUps, clients, selectedClientId]);

  const handleConfirmReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    rescheduleFollowUp(rescheduleTarget.id, newSlot.trim() || "Dec 3, 11:00 IST");
    setRescheduleTarget(null);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lead Follow-up Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track scheduled callbacks, overdue follow-ups, and demo appointments.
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

      <LeadsSubNav active="follow-ups" />

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Scheduled Follow-Ups
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upcoming and overdue sales touchpoints.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Lead Name</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Owner</th>
                <th className="px-3 py-3">Follow-up Date</th>
                <th className="px-3 py-3">Channel</th>
                <th className="px-3 py-3">Priority</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleFollowUps.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/leads/detail?id=${item.leadId}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {item.leadName}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {item.clientName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{item.owner}</td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {item.followUpDate}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{item.channel}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={item.priority} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {item.priority === "Due Today" ? (
                      <button
                        type="button"
                        onClick={() => completeFollowUp(item.id)}
                        className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                      >
                        Complete
                      </button>
                    ) : item.priority === "Scheduled" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setNewSlot("Dec 3, 11:00 IST");
                          setRescheduleTarget(item);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        Reschedule
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-600">Done</span>
                    )}
                  </td>
                </tr>
              ))}
              {visibleFollowUps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No scheduled follow-ups for the selected client.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={visibleFollowUps.length} />
      </div>

      {rescheduleTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmReschedule}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Reschedule Follow-Up — {rescheduleTarget.leadName}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  New Follow-up Slot
                </label>
                <input
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setNewSlot(slot)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:text-[#1456db] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Confirm Slot
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

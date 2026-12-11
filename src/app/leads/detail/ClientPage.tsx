"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, User } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/format";

export default function LeadDetailsPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { leads, teamMembers, moveLeadStage, assignLead, addLeadNote } = useAdPilot();

  const lead = leads.find((l) => l.id === id) ?? leads[0];
  const [note, setNote] = useState("");
  const [assignee, setAssignee] = useState(lead?.assignedTo ?? "Unassigned");
  const [assignOpen, setAssignOpen] = useState(false);

  const assigneeOptions = Array.from(
    new Set([
      "Unassigned",
      ...teamMembers.map((m) => m.name),
      "Ananya Rao",
      "Rohan Verma",
      "Priya Nair",
      "Kabir Mehta",
      ...(assignee ? [assignee] : []),
    ])
  );

  if (!lead) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No lead record found.{" "}
        <Link href="/leads" className="font-semibold text-[#1456db] hover:underline">
          Back to Leads
        </Link>
      </div>
    );
  }

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    addLeadNote(lead.id, note);
    setNote("");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lead.name} — Lead Profile
            </h1>
            <StatusBadge label={lead.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Source: {lead.source} · {lead.campaignName} ({lead.clientName})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setAssignee(lead.assignedTo);
              setAssignOpen((v) => !v);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <User className="h-3.5 w-3.5" />
            <span>Assign Lead</span>
          </button>
          <button
            type="button"
            disabled={lead.status === "Converted"}
            onClick={() => moveLeadStage(lead.id, "Converted")}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white transition",
              lead.status === "Converted"
                ? "bg-emerald-600"
                : "bg-[#1456db] hover:bg-[#1148b8]"
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{lead.status === "Converted" ? "Converted" : "Mark Converted"}</span>
          </button>
        </div>
      </div>

      {assignOpen ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Reassign Lead Owner:
          </span>
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {assigneeOptions.map((member) => (
              <option key={member} value={member}>
                {member}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              assignLead(lead.id, assignee);
              setAssignOpen(false);
            }}
            className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white"
          >
            Save Owner
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Contact &amp; Attribution
          </h2>
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Phone:</dt>
              <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">
                {lead.phone}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Email:</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">{lead.email}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Ad:</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">{lead.adName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Assigned:</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">{lead.assignedTo}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Follow-up:</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">
                {lead.followUpDate}
              </dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              href="/leads/table"
              className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
            >
              ← Back to Lead Table
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Activity Timeline &amp; Notes
          </h2>

          <div className="mt-4 space-y-2.5">
            {lead.activities.length > 0 ? (
              lead.activities.map((act) => (
                <div
                  key={act.id}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300"
                >
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {act.timestamp}:
                  </span>{" "}
                  {act.text}
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800">
                No follow-up notes recorded yet.
              </div>
            )}
          </div>

          <form onSubmit={handleSaveNote} className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a follow-up note..."
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
              >
                Save Note
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

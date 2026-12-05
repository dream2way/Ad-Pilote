"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { TeamMember } from "@/lib/types";

export default function TeamMemberDetailsPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const router = useRouter();
  const { teamMembers, updateTeamMemberRole, removeTeamMember } = useAdPilot();

  const member = teamMembers.find((m) => m.id === id) ?? teamMembers[0];
  const [roleOpen, setRoleOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [nextRole, setNextRole] = useState<TeamMember["role"]>(member?.role ?? "Analyst");

  if (!member) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No team member found.{" "}
        <Link href="/team" className="font-semibold text-[#1456db] hover:underline">
          Back to Team
        </Link>
      </div>
    );
  }

  const activities = member.activities ?? [];

  const handleRemove = () => {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    removeTeamMember(member.id);
    router.push("/team");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {member.name} — {member.role}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {member.email} · Assigned Clients: {member.assignedClients.join(", ")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setNextRole(member.role);
              setConfirmRemove(false);
              setRoleOpen((v) => !v);
            }}
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Change Role
          </button>
          <button
            type="button"
            disabled={teamMembers.length <= 1}
            onClick={handleRemove}
            className={
              confirmRemove
                ? "inline-flex h-9 items-center rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                : "inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }
          >
            {confirmRemove ? "Confirm Remove" : "Remove Member"}
          </button>
        </div>
      </div>

      {roleOpen ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Update Workspace Role:
          </span>
          <select
            value={nextRole}
            onChange={(e) => setNextRole(e.target.value as TeamMember["role"])}
            className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="Organization Owner">Organization Owner</option>
            <option value="Agency Manager">Agency Manager</option>
            <option value="Analyst">Analyst</option>
            <option value="Client User">Client User</option>
          </select>
          <button
            type="button"
            onClick={() => {
              updateTeamMemberRole(member.id, nextRole);
              setRoleOpen(false);
            }}
            className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1148b8]"
          >
            Save Role
          </button>
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Team Activity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Audit trail of actions by {member.name}.
            </p>
          </div>
          <Link
            href="/team"
            className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
          >
            ← Back to Team
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Workspace / Client</th>
                <th className="px-5 py-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activities.map((act) => (
                <tr key={act.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                    {act.timestamp}
                  </td>
                  <td className="px-3 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {act.action}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {act.workspace}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">{act.target}</td>
                </tr>
              ))}
              {activities.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">
                    No activity recorded yet for {member.name}.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={activities.length} />
      </div>
    </div>
  );
}

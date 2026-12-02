"use client";

import React, { useState } from "react";
import { UserPlus, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { TeamMember } from "@/lib/types";

export default function TeamMembersPage() {
  const { teamMembers, inviteTeamMember } = useAdPilot();
  const [inviteOpen, setInviteOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamMember["role"]>("Account Manager");

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    inviteTeamMember({
      name: name.trim(),
      email: email.trim(),
      role,
      assignedClients: ["SKV Mattress"],
    });
    setName("");
    setEmail("");
    setInviteOpen(false);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Members
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage agency roles, client workspace access, and CRM ownership permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Invite Member</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Agency Roster ({teamMembers.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dream2Way Digital internal team permissions.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Member</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Assigned Workspaces</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {teamMembers.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-[11px] font-bold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
                        {member.initials}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {member.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-slate-500 dark:text-slate-400">
                    {member.email}
                  </td>
                  <td className="px-3 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                    {member.role}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {member.assignedClients.join(", ")}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={member.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right text-slate-500 dark:text-slate-400">
                    {member.lastActive}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar total={teamMembers.length} />
      </div>

      {inviteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleInvite}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Invite Team Member
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Siddharth Menon"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Agency Email *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="siddharth@dream2way.in"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as TeamMember["role"])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Account Manager">Account Manager</option>
                  <option value="Performance Analyst">Performance Analyst</option>
                  <option value="CRM Specialist">CRM Specialist</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Send Invite
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

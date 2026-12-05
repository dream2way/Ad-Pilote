"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ShieldCheck, UserPlus } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { TeamMember } from "@/lib/types";

function getRoleVariant(role: TeamMember["role"]) {
  if (role === "Organization Owner") return "blue" as const;
  if (role === "Agency Manager") return "green" as const;
  if (role === "Client User") return "peach" as const;
  return "slate" as const;
}

export default function TeamMembersPage() {
  const { teamMembers, clients, selectedClientId, selectedAgency } = useAdPilot();

  const visibleMembers = useMemo(() => {
    if (selectedClientId === "all") return teamMembers;
    const clientName = clients.find((c) => c.id === selectedClientId)?.name;
    if (!clientName) return teamMembers;
    return teamMembers.filter(
      (m) =>
        m.assignedClients.some((c) => c.startsWith("All Clients")) ||
        m.assignedClients.includes(clientName)
    );
  }, [teamMembers, clients, selectedClientId]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Members
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage agency staff, role assignments, and client workspace access.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/team/roles"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Permissions Matrix</span>
          </Link>
          <Link
            href="/team/invite"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Invite Team Member</span>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Agency Directory
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active {selectedAgency} team members.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Name</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Assigned Clients</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleMembers.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/team/detail?id=${member.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {member.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-400">
                    {member.email}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={member.role} variant={getRoleVariant(member.role)} />
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {member.assignedClients.join(", ")}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={member.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/team/detail?id=${member.id}`}
                      className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
              {visibleMembers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No team members assigned to the selected client.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={visibleMembers.length} />
      </div>
    </div>
  );
}

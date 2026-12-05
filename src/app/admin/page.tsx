"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CheckCircle2,
  Network,
  Users,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface PlatformModuleRow {
  id: string;
  name: string;
  status: "Operational" | "Normal";
  statusVariant: "green" | "blue" | "peach";
  keyMetric: string;
  href: string;
}

export default function PlatformAdminDashboardPage() {
  const { clients, teamMembers, adAccounts, aiThreads } = useAdPilot();
  const [page, setPage] = useState(1);

  const platformModules: PlatformModuleRow[] = [
    {
      id: "mod-users",
      name: "User Management",
      status: "Operational",
      statusVariant: "green",
      keyMetric: `${teamMembers.length} active account(s)`,
      href: "/admin/users",
    },
    {
      id: "mod-orgs",
      name: "Organization Management",
      status: "Operational",
      statusVariant: "green",
      keyMetric: `${clients.length} client workspace(s)`,
      href: "/admin/organizations",
    },
    {
      id: "mod-api",
      name: "API Usage Monitoring",
      status: "Normal",
      statusVariant: "blue",
      keyMetric: `${adAccounts.length} connected account(s)`,
      href: "/admin/api-usage",
    },
    {
      id: "mod-ai",
      name: "AI Usage Monitoring",
      status: "Normal",
      statusVariant: "peach",
      keyMetric: `${aiThreads.length} AI thread(s)`,
      href: "/admin/ai-usage",
    },
  ];

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Super-Admin Console: Platform-wide metrics across all AdPilot(e) tenant organizations." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor global users, organizations, Meta API usage, AI consumption, and system health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/system-health"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>System Health</span>
          </Link>

          <Link
            href="/admin/users"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Manage Users</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Organizations"
          value={String(clients.length)}
          valueColor="blue"
          icon={<Building2 className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Active Users"
          value={String(teamMembers.length)}
          icon={<Users className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Connected Meta Accounts"
          value={String(adAccounts.length)}
          icon={<Network className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="API Success Rate"
          value={adAccounts.length > 0 ? "100%" : "—"}
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Platform Modules
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Quick navigation to super-admin operations.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Module</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Key Metric</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {platformModules.map((mod) => (
                <tr key={mod.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 text-slate-800 dark:text-slate-200">{mod.name}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={mod.status} variant={mod.statusVariant} />
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {mod.keyMetric}
                  </td>
                  <td className="px-5 py-3.5">
                    <Link
                      href={mod.href}
                      className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={platformModules.length}
          page={page}
          pageSize={10}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

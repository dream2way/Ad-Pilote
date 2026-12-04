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

const PLATFORM_MODULES: PlatformModuleRow[] = [
  {
    id: "mod-users",
    name: "User Management",
    status: "Operational",
    statusVariant: "green",
    keyMetric: "412 active accounts",
    href: "/admin/users",
  },
  {
    id: "mod-orgs",
    name: "Organization Management",
    status: "Operational",
    statusVariant: "green",
    keyMetric: "84 agencies & brands",
    href: "/admin/organizations",
  },
  {
    id: "mod-api",
    name: "API Usage Monitoring",
    status: "Normal",
    statusVariant: "blue",
    keyMetric: "1.4M Meta calls / 24h",
    href: "/admin/api-usage",
  },
  {
    id: "mod-ai",
    name: "AI Usage Monitoring",
    status: "Normal",
    statusVariant: "peach",
    keyMetric: "84,200 AI analyses / mo",
    href: "/admin/ai-usage",
  },
];

export default function PlatformAdminDashboardPage() {
  const [page, setPage] = useState(1);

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
          value="84"
          valueColor="blue"
          badge="+6 this mo"
          badgeTone="green"
          icon={<Building2 className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Active Users"
          value="412"
          badge="94% WAU"
          badgeTone="green"
          icon={<Users className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Connected Meta Accounts"
          value="296"
          icon={<Network className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="API Success Rate"
          value="99.92%"
          badge="Healthy"
          badgeTone="green"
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
              {PLATFORM_MODULES.map((mod) => (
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
          total={PLATFORM_MODULES.length}
          page={page}
          pageSize={10}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

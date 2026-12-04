"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface TenantOrganization {
  id: string;
  name: string;
  plan: "Agency Suite" | "Pro Tier";
  clients: number;
  metaAccounts: number;
  status: "Active";
}

const TENANT_ORGANIZATIONS: TenantOrganization[] = [
  {
    id: "org-dream2way",
    name: "Dream2Way Digital",
    plan: "Agency Suite",
    clients: 14,
    metaAccounts: 6,
    status: "Active",
  },
  {
    id: "org-apex",
    name: "Apex Performance Media",
    plan: "Pro Tier",
    clients: 5,
    metaAccounts: 4,
    status: "Active",
  },
];

const PAGE_SIZE = 10;

export default function OrganizationManagementPage() {
  const [page, setPage] = useState(1);

  const paginatedOrgs = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return TENANT_ORGANIZATIONS.slice(start, start + PAGE_SIZE);
  }, [page]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Organization Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage agency and brand tenants, seat limits, and Meta account quotas.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Admin Dashboard</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Tenant Organizations (Sample)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active workspaces on AdPilot(e).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Organization</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Clients</th>
                <th className="px-3 py-3">Meta Accounts</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedOrgs.map((org) => (
                <tr key={org.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 text-slate-800 dark:text-slate-200">{org.name}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={org.plan} />
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {org.clients}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {org.metaAccounts}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge label={org.status} variant="green" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={TENANT_ORGANIZATIONS.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

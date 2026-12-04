"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface TenantSubscription {
  id: string;
  organization: string;
  tier: "Starter Tier" | "Pro Tier" | "Agency Suite";
  renewalDate: string;
  status: "Active" | "Trialing" | "Past Due";
}

const INITIAL_SUBSCRIPTIONS: TenantSubscription[] = [
  {
    id: "sub-1",
    organization: "Dream2Way Digital",
    tier: "Agency Suite",
    renewalDate: "Jan 1, 2027",
    status: "Active",
  },
  {
    id: "sub-2",
    organization: "Apex Performance Media",
    tier: "Pro Tier",
    renewalDate: "Dec 18, 2026",
    status: "Active",
  },
];

const PAGE_SIZE = 10;

export default function PlatformSubscriptionManagementPage() {
  const { showToast } = useAdPilot();
  const [subscriptions, setSubscriptions] =
    useState<TenantSubscription[]>(INITIAL_SUBSCRIPTIONS);
  const [page, setPage] = useState(1);
  const [managing, setManaging] = useState<TenantSubscription | null>(null);
  const [draftTier, setDraftTier] = useState<TenantSubscription["tier"]>("Agency Suite");
  const [draftStatus, setDraftStatus] = useState<TenantSubscription["status"]>("Active");

  const paginatedSubscriptions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return subscriptions.slice(start, start + PAGE_SIZE);
  }, [subscriptions, page]);

  const openManage = (sub: TenantSubscription) => {
    setManaging(sub);
    setDraftTier(sub.tier);
    setDraftStatus(sub.status);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managing) return;
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === managing.id ? { ...s, tier: draftTier, status: draftStatus } : s
      )
    );
    showToast(
      "Subscription updated",
      `${managing.organization} set to ${draftTier} (${draftStatus}).`
    );
    setManaging(null);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Subscription Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Oversee tenant plan statuses, renewals, and tier configurations.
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
            Tenant Subscriptions
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active, trialing, and past-due accounts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Organization</th>
                <th className="px-3 py-3">Tier</th>
                <th className="px-3 py-3">Renewal Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedSubscriptions.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 text-slate-800 dark:text-slate-200">
                    {sub.organization}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{sub.tier}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {sub.renewalDate}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={sub.status} />
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => openManage(sub)}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={subscriptions.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {managing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Manage Subscription · {managing.organization}
              </h3>
              <button
                type="button"
                onClick={() => setManaging(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Subscription Tier
                </label>
                <select
                  value={draftTier}
                  onChange={(e) => setDraftTier(e.target.value as TenantSubscription["tier"])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Starter Tier">Starter Tier</option>
                  <option value="Pro Tier">Pro Tier</option>
                  <option value="Agency Suite">Agency Suite</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Status
                </label>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as TenantSubscription["status"])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Active">Active</option>
                  <option value="Trialing">Trialing</option>
                  <option value="Past Due">Past Due</option>
                </select>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManaging(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

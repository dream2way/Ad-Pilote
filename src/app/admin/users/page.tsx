"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface PlatformUser {
  id: string;
  name: string;
  email: string;
  organization: string;
  role: "Org Owner" | "Agency Manager" | "Analyst" | "Client User";
  status: "Active" | "Suspended";
}

const INITIAL_PLATFORM_USERS: PlatformUser[] = [
  {
    id: "usr-1",
    name: "Aarav Sharma",
    email: "aarav@dream2way.in",
    organization: "Dream2Way Digital",
    role: "Org Owner",
    status: "Active",
  },
  {
    id: "usr-2",
    name: "Priya Nair",
    email: "priya@dream2way.in",
    organization: "Dream2Way Digital",
    role: "Agency Manager",
    status: "Active",
  },
];

const PAGE_SIZE = 10;

export default function PlatformUserManagementPage() {
  const { showToast } = useAdPilot();
  const [users, setUsers] = useState<PlatformUser[]>(INITIAL_PLATFORM_USERS);
  const [page, setPage] = useState(1);
  const [inspecting, setInspecting] = useState<PlatformUser | null>(null);
  const [draftRole, setDraftRole] = useState<PlatformUser["role"]>("Org Owner");

  const paginatedUsers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return users.slice(start, start + PAGE_SIZE);
  }, [users, page]);

  const openInspect = (user: PlatformUser) => {
    setInspecting(user);
    setDraftRole(user.role);
  };

  const handleSaveRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspecting) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === inspecting.id ? { ...u, role: draftRole } : u))
    );
    showToast("User role updated", `${inspecting.name} is now ${draftRole}.`);
    setInspecting(null);
  };

  const handleToggleSuspend = () => {
    if (!inspecting) return;
    const nextStatus: PlatformUser["status"] =
      inspecting.status === "Active" ? "Suspended" : "Active";
    setUsers((prev) =>
      prev.map((u) => (u.id === inspecting.id ? { ...u, status: nextStatus } : u))
    );
    showToast(
      nextStatus === "Suspended" ? "User suspended" : "User reactivated",
      `${inspecting.name} (${inspecting.email}) is now ${nextStatus}.`
    );
    setInspecting(null);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform User Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Inspect, suspend, or update roles for users across all tenant organizations.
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
            Global Users (Sample)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Registered platform users.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Name</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 text-slate-800 dark:text-slate-200">{user.name}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{user.email}</td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {user.organization}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{user.role}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge
                      label={user.status}
                      variant={user.status === "Active" ? "green" : "red"}
                    />
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => openInspect(user)}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={users.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {inspecting ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveRole}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Inspect User · {inspecting.name}
              </h3>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {inspecting.email}
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Organization: {inspecting.organization}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Platform Role
                </label>
                <select
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value as PlatformUser["role"])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Org Owner">Org Owner</option>
                  <option value="Agency Manager">Agency Manager</option>
                  <option value="Analyst">Analyst</option>
                  <option value="Client User">Client User</option>
                </select>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleToggleSuspend}
                className={
                  inspecting.status === "Active"
                    ? "rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                    : "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                }
              >
                {inspecting.status === "Active" ? "Suspend User" : "Reactivate User"}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInspecting(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
                >
                  Update Role
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

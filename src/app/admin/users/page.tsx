"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, KeyRound, Plus, RefreshCw, Search, Shield, Trash2 } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import {
  bulkUpdatePlatformUsers,
  createPlatformUser,
  deletePlatformUser,
  downloadAdminCsv,
  fetchPlatformUsers,
  sendUserPasswordReset,
  updatePlatformUser,
  type PlatformUserRecord,
  type PlatformUserRole,
} from "@/lib/admin/client";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AdminModal } from "@/components/admin/AdminModal";

const PAGE_SIZE = 10;

export default function PlatformUserManagementPage() {
  const { showToast } = useAdPilot();
  const { user: authUser } = useAuth();
  const [users, setUsers] = useState<PlatformUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [adminOnly, setAdminOnly] = useState(false);

  const [inspecting, setInspecting] = useState<PlatformUserRecord | null>(null);
  const [draftRole, setDraftRole] = useState<PlatformUserRole>("Org Owner");
  const [draftOrg, setDraftOrg] = useState("");
  const [draftAdmin, setDraftAdmin] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [inspectResetLink, setInspectResetLink] = useState<string | null>(null);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [bulkRole, setBulkRole] = useState<PlatformUserRole>("Analyst");

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newOrg, setNewOrg] = useState("");
  const [newRole, setNewRole] = useState<PlatformUserRole>("Analyst");
  const [newPassword, setNewPassword] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);

  const tableTitleId = useId();
  const searchInputId = useId();

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPlatformUsers();
      setUsers(list);
    } catch (err) {
      showToast(
        "Failed to load platform users",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await fetchPlatformUsers();
        if (!cancelled) setUsers(list);
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load platform users",
            err instanceof Error ? err.message : "Unknown error",
            "warning"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (adminOnly && !u.isPlatformAdmin) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.organization.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter, statusFilter, adminOnly]);

  const paginatedUsers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, page]);

  const openInspect = (u: PlatformUserRecord) => {
    setInspecting(u);
    setDraftRole(u.role);
    setDraftOrg(u.organization);
    setDraftAdmin(u.isPlatformAdmin);
    setConfirmDelete(false);
    setInspectResetLink(null);
  };

  const handleGenerateResetLink = async () => {
    if (!inspecting || saving) return;
    setSaving(true);
    try {
      const res = await sendUserPasswordReset(inspecting.email, inspecting.organization);
      setInspectResetLink(res.resetLink);
      showToast("Password reset link generated", `Ready to share with ${inspecting.email}.`);
    } catch (err) {
      showToast(
        "Failed to generate reset link",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleSelectUid = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const allVisibleSelected =
    paginatedUsers.length > 0 && paginatedUsers.every((u) => selectedUids.includes(u.uid));

  const handleToggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(paginatedUsers.map((u) => u.uid));
      setSelectedUids((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const next = new Set(selectedUids);
      for (const u of paginatedUsers) next.add(u.uid);
      setSelectedUids(Array.from(next));
    }
  };

  const handleBulkAction = async (patch: {
    role?: PlatformUserRole;
    status?: "Active" | "Suspended";
  }) => {
    if (selectedUids.length === 0 || saving) return;
    setSaving(true);
    try {
      await bulkUpdatePlatformUsers({ uids: selectedUids, ...patch });
      await loadUsers();
      showToast("Bulk update applied", `Updated ${selectedUids.length} selected user(s).`);
      setSelectedUids([]);
    } catch (err) {
      showToast(
        "Bulk update failed",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportUsersCsv = () => {
    downloadAdminCsv(
      "adpilote-platform-users.csv",
      ["UID", "Name", "Email", "Organization", "Role", "Platform Admin", "Status", "Last Login"],
      filteredUsers.map((u) => [
        u.uid,
        u.name,
        u.email,
        u.organization,
        u.role,
        u.isPlatformAdmin ? "Yes" : "No",
        u.status,
        u.lastLoginAt ?? "",
      ])
    );
    showToast("Exported users CSV", `${filteredUsers.length} user record(s).`);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspecting || saving) return;
    setSaving(true);
    try {
      await updatePlatformUser({
        uid: inspecting.uid,
        role: draftRole,
        organization: draftOrg.trim() || inspecting.organization,
        isPlatformAdmin: draftAdmin,
      });
      await loadUsers();
      showToast("User updated", `${inspecting.name} saved as ${draftRole}.`);
      setInspecting(null);
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update user",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSuspend = async () => {
    if (!inspecting || saving) return;
    const nextStatus: PlatformUserRecord["status"] =
      inspecting.status === "Active" ? "Suspended" : "Active";
    setSaving(true);
    try {
      await updatePlatformUser({
        uid: inspecting.uid,
        status: nextStatus,
        organization: inspecting.organization,
      });
      await loadUsers();
      showToast(
        nextStatus === "Suspended" ? "User suspended" : "User reactivated",
        `${inspecting.name} (${inspecting.email}) is now ${nextStatus}.`
      );
      setInspecting(null);
    } catch (err) {
      showToast(
        "Status update failed",
        err instanceof Error ? err.message : "Unable to update status",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!inspecting || saving) return;
    setSaving(true);
    try {
      await deletePlatformUser(inspecting.uid);
      await loadUsers();
      showToast("User deleted", `${inspecting.email} was removed.`, "info");
      setInspecting(null);
    } catch (err) {
      showToast(
        "Delete failed",
        err instanceof Error ? err.message : "Unable to delete user",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await createPlatformUser({
        name: newName,
        email: newEmail,
        organization: newOrg || "AdPilot Workspace",
        role: newRole,
        password: newPassword.trim() || undefined,
        isPlatformAdmin: newIsAdmin,
      });
      setLastInviteLink(res.inviteLink ?? null);
      await loadUsers();
      showToast("User created", `${res.user.name} (${res.user.email}) added.`);
      setNewName("");
      setNewEmail("");
      setNewOrg("");
      setNewPassword("");
      setNewIsAdmin(false);
      if (!res.inviteLink) {
        setCreateOpen(false);
      }
    } catch (err) {
      showToast(
        "Create user failed",
        err instanceof Error ? err.message : "Unable to create user",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const isSelf = Boolean(inspecting && authUser?.uid && inspecting.uid === authUser.uid);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform User Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Invite, inspect, suspend, delete, or grant platform admin roles across all tenant organizations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportUsersCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLastInviteLink(null);
              setCreateOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Invite / Create User</span>
          </button>

          <Link
            href="/admin"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin Dashboard</span>
          </Link>
        </div>
      </div>

      {/* Search & Filters */}
      <search>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[220px] flex-1">
            <label htmlFor={searchInputId} className="sr-only">
              Search users by name, email, or organization
            </label>
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              id={searchInputId}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or organization..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 focus:border-[#1456db] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Roles</option>
            <option value="Org Owner">Org Owner</option>
            <option value="Agency Manager">Agency Manager</option>
            <option value="Analyst">Analyst</option>
            <option value="Client User">Client User</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Suspended">Suspended</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={adminOnly}
              onChange={(e) => {
                setAdminOnly(e.target.checked);
                setPage(1);
              }}
              className="accent-[#1456db]"
            />
            <span>Platform Admins only</span>
          </label>
        </div>
      </search>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id={tableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
              Global Users
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {filteredUsers.length} matching registered user(s).
            </p>
          </div>

          {selectedUids.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/30">
              <span className="font-semibold text-[#1456db] dark:text-blue-300">
                {selectedUids.length} selected
              </span>
              <select
                aria-label="Bulk role"
                value={bulkRole}
                onChange={(e) => setBulkRole(e.target.value as PlatformUserRole)}
                className="h-7 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="Org Owner">Org Owner</option>
                <option value="Agency Manager">Agency Manager</option>
                <option value="Analyst">Analyst</option>
                <option value="Client User">Client User</option>
              </select>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleBulkAction({ role: bulkRole })}
                className="rounded bg-[#1456db] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1148b8] disabled:opacity-60"
              >
                Apply Role
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleBulkAction({ status: "Suspended" })}
                className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
              >
                Suspend
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleBulkAction({ status: "Active" })}
                className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                Reactivate
              </button>
            </div>
          ) : null}
        </div>

        <div tabIndex={0} role="region" aria-labelledby={tableTitleId} className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all visible users"
                    checked={allVisibleSelected}
                    onChange={handleToggleAllVisible}
                    className="accent-[#1456db]"
                  />
                </th>
                <th className="px-3 py-3">Name</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Admin</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!loading && paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500">
                    No platform users found.
                  </td>
                </tr>
              ) : null}
              {paginatedUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label={`Select ${u.name}`}
                      checked={selectedUids.includes(u.uid)}
                      onChange={() => toggleSelectUid(u.uid)}
                      className="accent-[#1456db]"
                    />
                  </td>
                  <td className="px-3 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                    {u.name}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {u.organization}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{u.role}</td>
                  <td className="px-3 py-3.5">
                    {u.isPlatformAdmin ? (
                      <StatusBadge label="Super Admin" variant="blue" />
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge
                      label={u.status}
                      variant={u.status === "Active" ? "green" : "red"}
                    />
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => openInspect(u)}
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
          total={filteredUsers.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Inspect / Edit User Dialog */}
      <AdminModal
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting ? `Inspect User · ${inspecting.name}` : "Inspect User"}
      >
        {inspecting ? (
          <form onSubmit={handleSaveUser} className="space-y-4 text-xs">
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="font-semibold text-slate-900 dark:text-white">
                {inspecting.email}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                UID: <span className="font-mono">{inspecting.uid}</span>
              </div>
              {inspecting.lastLoginAt ? (
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Last login: {new Date(inspecting.lastLoginAt).toLocaleString()}
                </div>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="inspect-org"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Organization
              </label>
              <input
                id="inspect-org"
                name="organization"
                type="text"
                value={draftOrg}
                onChange={(e) => setDraftOrg(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="inspect-role"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Platform Role
              </label>
              <select
                id="inspect-role"
                name="role"
                value={draftRole}
                onChange={(e) => setDraftRole(e.target.value as PlatformUserRole)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Org Owner">Org Owner</option>
                <option value="Agency Manager">Agency Manager</option>
                <option value="Analyst">Analyst</option>
                <option value="Client User">Client User</option>
              </select>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={draftAdmin}
                  disabled={isSelf}
                  onChange={(e) => setDraftAdmin(e.target.checked)}
                  className="mt-0.5 accent-[#1456db]"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <Shield className="h-3.5 w-3.5 text-[#1456db]" />
                    Platform Super-Admin Access
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                    {isSelf
                      ? "You cannot revoke your own platform admin privileges."
                      : "Grants access to /admin console and cross-tenant management."}
                  </span>
                </span>
              </label>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Account Recovery
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleGenerateResetLink()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <KeyRound className="h-3 w-3" />
                  <span>Generate Password Reset Link</span>
                </button>
              </div>
              {inspectResetLink ? (
                <input
                  type="text"
                  readOnly
                  value={inspectResetLink}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mt-2 h-8 w-full rounded border border-slate-200 bg-slate-50 px-2 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              ) : null}
            </div>

            {confirmDelete ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                <p className="font-semibold text-rose-800 dark:text-rose-200">
                  Permanently delete {inspecting.email}?
                </p>
                <p className="mt-0.5 text-[11px] text-rose-700 dark:text-rose-300">
                  This removes their Firebase Auth login and user profile.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Keep User
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDeleteUser()}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving || isSelf}
                  onClick={() => void handleToggleSuspend()}
                  className={
                    inspecting.status === "Active"
                      ? "rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                      : "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                  }
                >
                  {inspecting.status === "Active" ? "Suspend User" : "Reactivate User"}
                </button>

                {!isSelf && !confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    title="Delete User"
                    aria-label="Delete User"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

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
                  disabled={saving}
                  className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </AdminModal>

      {/* Invite / Create User Dialog */}
      <AdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Invite / Create Platform User"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
          <div>
            <label
              htmlFor="new-user-name"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Full Name
            </label>
            <input
              id="new-user-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Aarav Mehta"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="new-user-email"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Email Address
            </label>
            <input
              id="new-user-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="aarav@agency.example"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-user-org"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Organization
              </label>
              <input
                id="new-user-org"
                name="organization"
                type="text"
                value={newOrg}
                onChange={(e) => setNewOrg(e.target.value)}
                placeholder="Dream2Way Digital"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="new-user-role"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Role
              </label>
              <select
                id="new-user-role"
                name="role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as PlatformUserRole)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Org Owner">Org Owner</option>
                <option value="Agency Manager">Agency Manager</option>
                <option value="Analyst">Analyst</option>
                <option value="Client User">Client User</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-user-password"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Temporary Password (optional)
            </label>
            <input
              id="new-user-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to generate a password-setup link"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
            <input
              type="checkbox"
              checked={newIsAdmin}
              onChange={(e) => setNewIsAdmin(e.target.checked)}
              className="accent-[#1456db]"
            />
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Grant Platform Super-Admin access
            </span>
          </label>

          {lastInviteLink ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="font-semibold text-emerald-800 dark:text-emerald-200">
                Invite / Password Setup Link Generated
              </div>
              <input
                type="text"
                readOnly
                value={lastInviteLink}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-1.5 h-8 w-full rounded border border-emerald-300 bg-white px-2 font-mono text-[11px] text-slate-800 dark:border-emerald-800 dark:bg-slate-950 dark:text-slate-200"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8] disabled:opacity-60"
            >
              {saving ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}

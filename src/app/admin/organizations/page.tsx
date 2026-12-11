"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Plus, RefreshCw, Search, Settings2, Trash2 } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import {
  createTenantOrganization,
  deleteTenantOrganization,
  fetchTenantOrganizations,
  updateTenantOrganization,
  type SubscriptionStatus,
  type SubscriptionTier,
  type TenantOrganizationRecord,
} from "@/lib/admin/client";
import { formatINR } from "@/lib/format";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AdminModal } from "@/components/admin/AdminModal";

const PAGE_SIZE = 10;

export default function OrganizationManagementPage() {
  const { showToast } = useAdPilot();
  const [orgs, setOrgs] = useState<TenantOrganizationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [editing, setEditing] = useState<TenantOrganizationRecord | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPlan, setDraftPlan] = useState<SubscriptionTier>("Agency Suite");
  const [draftStatus, setDraftStatus] = useState<SubscriptionStatus>("Active");
  const [draftSeatLimit, setDraftSeatLimit] = useState(25);
  const [draftMetaLimit, setDraftMetaLimit] = useState(25);
  const [confirmDeleteOrg, setConfirmDeleteOrg] = useState(false);

  const [drilldownOrg, setDrilldownOrg] = useState<TenantOrganizationRecord | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [newPlan, setNewPlan] = useState<SubscriptionTier>("Agency Suite");
  const [newSeatLimit, setNewSeatLimit] = useState(25);
  const [newMetaLimit, setNewMetaLimit] = useState(25);

  const tableTitleId = useId();
  const searchId = useId();

  const loadOrgs = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchTenantOrganizations();
      setOrgs(list);
    } catch (err) {
      showToast(
        "Failed to load organizations",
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
        const list = await fetchTenantOrganizations();
        if (!cancelled) setOrgs(list);
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load organizations",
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

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orgs.filter((o) => {
      if (planFilter !== "all" && o.plan !== planFilter) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.ownerEmail.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
      );
    });
  }, [orgs, searchQuery, planFilter, statusFilter]);

  const paginatedOrgs = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredOrgs.slice(start, start + PAGE_SIZE);
  }, [filteredOrgs, page]);

  const openEdit = (org: TenantOrganizationRecord) => {
    setEditing(org);
    setDraftName(org.name);
    setDraftPlan(org.plan);
    setDraftStatus(org.status);
    setDraftSeatLimit(org.seatLimit);
    setDraftMetaLimit(org.metaAccountLimit);
    setConfirmDeleteOrg(false);
  };

  const handleDeleteOrg = async () => {
    if (!editing || saving) return;
    setSaving(true);
    try {
      await deleteTenantOrganization(editing.id);
      await loadOrgs();
      showToast("Organization deleted", `${editing.name} record was removed.`, "info");
      setEditing(null);
    } catch (err) {
      showToast(
        "Delete failed",
        err instanceof Error ? err.message : "Unable to delete organization",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    try {
      await updateTenantOrganization({
        id: editing.id,
        ownerUid: editing.ownerUid,
        name: draftName.trim() || editing.name,
        plan: draftPlan,
        status: draftStatus,
        seatLimit: Math.max(1, Number(draftSeatLimit)),
        metaAccountLimit: Math.max(1, Number(draftMetaLimit)),
      });
      await loadOrgs();
      showToast("Organization updated", `${draftName} saved (${draftPlan} · ${draftStatus}).`);
      setEditing(null);
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update organization",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await createTenantOrganization({
        name: newName,
        ownerEmail: newOwnerEmail,
        plan: newPlan,
        seatLimit: Math.max(1, Number(newSeatLimit)),
        metaAccountLimit: Math.max(1, Number(newMetaLimit)),
        status: "Active",
      });
      await loadOrgs();
      showToast("Organization created", `${newName} provisioned on ${newPlan}.`);
      setCreateOpen(false);
      setNewName("");
      setNewOwnerEmail("");
    } catch (err) {
      showToast(
        "Create organization failed",
        err instanceof Error ? err.message : "Unable to create organization",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Organization Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage agency and brand tenants, seat quotas, Meta account limits, and workspace drill-downs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOrgs()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Organization</span>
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
            <label htmlFor={searchId} className="sr-only">
              Search organizations
            </label>
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              id={searchId}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search organization name or owner email..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 focus:border-[#1456db] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter by plan"
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Plans</option>
            <option value="Starter Tier">Starter Tier</option>
            <option value="Pro Tier">Pro Tier</option>
            <option value="Agency Suite">Agency Suite</option>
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
            <option value="Trialing">Trialing</option>
            <option value="Past Due">Past Due</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>
      </search>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={tableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
            Tenant Organizations
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {filteredOrgs.length} tenant workspace(s) on AdPilot(e).
          </p>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={tableTitleId} className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Organization</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Clients</th>
                <th className="px-3 py-3">Seats Used / Quota</th>
                <th className="px-3 py-3">Meta Accounts / Quota</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!loading && paginatedOrgs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No tenant organizations found.
                  </td>
                </tr>
              ) : null}
              {paginatedOrgs.map((org) => (
                <tr key={org.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{org.name}</div>
                    {org.ownerEmail ? (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {org.ownerEmail}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={org.plan} />
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {org.clientsCount}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {org.usersCount} / {org.seatLimit}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {org.metaAccountsCount} / {org.metaAccountLimit}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={org.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDrilldownOrg(org)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(org)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredOrgs.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Create Organization Dialog */}
      <AdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Tenant Organization"
      >
        <form onSubmit={handleCreateOrg} className="space-y-3.5 text-xs">
          <div>
            <label
              htmlFor="org-create-name"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Organization Name
            </label>
            <input
              id="org-create-name"
              name="name"
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Horizon Growth Media"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="org-create-owner"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Owner Email (optional — links existing user workspace)
            </label>
            <input
              id="org-create-owner"
              name="ownerEmail"
              type="email"
              value={newOwnerEmail}
              onChange={(e) => setNewOwnerEmail(e.target.value)}
              placeholder="owner@horizon.example"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="org-create-plan"
              className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
            >
              Plan Tier
            </label>
            <select
              id="org-create-plan"
              value={newPlan}
              onChange={(e) => {
                const next = e.target.value as SubscriptionTier;
                setNewPlan(next);
                if (next === "Starter Tier") {
                  setNewSeatLimit(2);
                  setNewMetaLimit(1);
                } else if (next === "Pro Tier") {
                  setNewSeatLimit(10);
                  setNewMetaLimit(5);
                } else {
                  setNewSeatLimit(25);
                  setNewMetaLimit(25);
                }
              }}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="Starter Tier">Starter Tier</option>
              <option value="Pro Tier">Pro Tier</option>
              <option value="Agency Suite">Agency Suite</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="org-create-seats"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Seat Quota
              </label>
              <input
                id="org-create-seats"
                type="number"
                min={1}
                value={newSeatLimit}
                onChange={(e) => setNewSeatLimit(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="org-create-meta"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Meta Account Quota
              </label>
              <input
                id="org-create-meta"
                type="number"
                min={1}
                value={newMetaLimit}
                onChange={(e) => setNewMetaLimit(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8] disabled:opacity-60"
            >
              {saving ? "Creating..." : "Create Organization"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Edit Organization & Quotas Dialog */}
      <AdminModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Manage Organization · ${editing.name}` : "Manage Organization"}
      >
        {editing ? (
          <form onSubmit={handleSaveOrg} className="space-y-3.5 text-xs">
            <div>
              <label
                htmlFor="org-edit-name"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Organization Name
              </label>
              <input
                id="org-edit-name"
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="org-edit-plan"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Plan Tier
                </label>
                <select
                  id="org-edit-plan"
                  value={draftPlan}
                  onChange={(e) => setDraftPlan(e.target.value as SubscriptionTier)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Starter Tier">Starter Tier</option>
                  <option value="Pro Tier">Pro Tier</option>
                  <option value="Agency Suite">Agency Suite</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="org-edit-status"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Tenant Status
                </label>
                <select
                  id="org-edit-status"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as SubscriptionStatus)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Active">Active</option>
                  <option value="Trialing">Trialing</option>
                  <option value="Past Due">Past Due</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="org-edit-seats"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Seat Limit ({editing.usersCount} used)
                </label>
                <input
                  id="org-edit-seats"
                  type="number"
                  min={1}
                  value={draftSeatLimit}
                  onChange={(e) => setDraftSeatLimit(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="org-edit-meta"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Meta Account Quota ({editing.metaAccountsCount} used)
                </label>
                <input
                  id="org-edit-meta"
                  type="number"
                  min={1}
                  value={draftMetaLimit}
                  onChange={(e) => setDraftMetaLimit(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            {confirmDeleteOrg ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                <p className="font-semibold text-rose-800 dark:text-rose-200">
                  Delete organization record &ldquo;{editing.name}&rdquo;?
                </p>
                <p className="mt-0.5 text-[11px] text-rose-700 dark:text-rose-300">
                  Removes the admin organization record and quota overrides.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOrg(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Keep Organization
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDeleteOrg()}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 pt-2">
              {!confirmDeleteOrg ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOrg(true)}
                  title="Delete Organization"
                  aria-label="Delete Organization"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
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

      {/* Tenant Workspace Drill-Down Dialog */}
      <AdminModal
        open={Boolean(drilldownOrg)}
        onClose={() => setDrilldownOrg(null)}
        title={drilldownOrg ? `Workspace Drill-Down · ${drilldownOrg.name}` : "Workspace Drill-Down"}
        maxWidthClass="max-w-2xl"
      >
        {drilldownOrg ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">Clients</div>
                <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {drilldownOrg.clientsCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">Campaigns</div>
                <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {drilldownOrg.campaignsCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">CRM Leads</div>
                <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {drilldownOrg.leadsCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">AI Threads</div>
                <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {drilldownOrg.aiThreadsCount}
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-800 dark:text-slate-200">
                Connected Meta Ad Accounts ({drilldownOrg.metaAccountsSummary.length})
              </h3>
              {drilldownOrg.metaAccountsSummary.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-3 text-slate-500 dark:border-slate-800">
                  No Meta ad accounts connected in this workspace.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                      <tr>
                        <th className="px-3 py-2">Account</th>
                        <th className="px-3 py-2">30d Spend</th>
                        <th className="px-3 py-2">Health</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {drilldownOrg.metaAccountsSummary.map((acc) => (
                        <tr key={acc.id}>
                          <td className="px-3 py-2 font-medium">{acc.name}</td>
                          <td className="px-3 py-2 tabular-nums">{formatINR(acc.spend30d)}</td>
                          <td className="px-3 py-2">
                            <StatusBadge label={acc.permissionStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-800 dark:text-slate-200">
                Client Workspaces ({drilldownOrg.clientsSummary.length})
              </h3>
              {drilldownOrg.clientsSummary.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-3 text-slate-500 dark:border-slate-800">
                  No clients created yet.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                      <tr>
                        <th className="px-3 py-2">Client</th>
                        <th className="px-3 py-2">Spend</th>
                        <th className="px-3 py-2">Leads</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {drilldownOrg.clientsSummary.map((cl) => (
                        <tr key={cl.id}>
                          <td className="px-3 py-2 font-medium">{cl.name}</td>
                          <td className="px-3 py-2 tabular-nums">{formatINR(cl.totalSpend)}</td>
                          <td className="px-3 py-2 tabular-nums">{cl.totalLeads}</td>
                          <td className="px-3 py-2">
                            <StatusBadge label={cl.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-800 dark:text-slate-200">
                Team Members ({drilldownOrg.teamMembersSummary?.length ?? drilldownOrg.usersCount})
              </h3>
              {(drilldownOrg.teamMembersSummary ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-3 text-slate-500 dark:border-slate-800">
                  No additional workspace team members listed.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                      <tr>
                        <th className="px-3 py-2">Member</th>
                        <th className="px-3 py-2">Role</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(drilldownOrg.teamMembersSummary ?? []).map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2">
                            <div className="font-medium">{m.name}</div>
                            {m.email ? <div className="text-[11px] text-slate-500">{m.email}</div> : null}
                          </td>
                          <td className="px-3 py-2">{m.role}</td>
                          <td className="px-3 py-2">
                            <StatusBadge label={m.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-800 dark:text-slate-200">
                Campaigns Snapshot ({drilldownOrg.campaignsSummary?.length ?? drilldownOrg.campaignsCount})
              </h3>
              {(drilldownOrg.campaignsSummary ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-3 text-slate-500 dark:border-slate-800">
                  No campaigns synced in this workspace.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                      <tr>
                        <th className="px-3 py-2">Campaign</th>
                        <th className="px-3 py-2">Spent</th>
                        <th className="px-3 py-2">Results</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(drilldownOrg.campaignsSummary ?? []).map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2 font-medium">{c.name}</td>
                          <td className="px-3 py-2 tabular-nums">{formatINR(c.spent)}</td>
                          <td className="px-3 py-2 tabular-nums">{c.results}</td>
                          <td className="px-3 py-2">
                            <StatusBadge label={c.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/admin/subscriptions"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Manage Billing →
                </Link>
                <Link
                  href="/admin/logs"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Platform Logs →
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setDrilldownOrg(null)}
                className="rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Receipt, RefreshCw, Search, Webhook } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import {
  createPlatformInvoice,
  downloadAdminCsv,
  fetchPlatformSubscriptions,
  updatePlatformInvoiceStatus,
  updatePlatformSubscription,
  type PlatformInvoiceRecord,
  type SubscriptionTier,
  type TenantSubscriptionRecord,
} from "@/lib/admin/client";
import { formatINR } from "@/lib/format";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AdminModal } from "@/components/admin/AdminModal";

const PAGE_SIZE = 10;

export default function PlatformSubscriptionManagementPage() {
  const { showToast } = useAdPilot();
  const [subscriptions, setSubscriptions] = useState<TenantSubscriptionRecord[]>([]);
  const [invoices, setInvoices] = useState<PlatformInvoiceRecord[]>([]);
  const [webhookStatus, setWebhookStatus] = useState({
    stripeConfigured: false,
    razorpayConfigured: false,
    endpointPath: "/api/billing-webhook",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [managing, setManaging] = useState<TenantSubscriptionRecord | null>(null);
  const [draftTier, setDraftTier] = useState<SubscriptionTier>("Agency Suite");
  const [draftStatus, setDraftStatus] = useState<TenantSubscriptionRecord["status"]>("Active");
  const [draftRenewalDate, setDraftRenewalDate] = useState("");
  const [draftProvider, setDraftProvider] =
    useState<TenantSubscriptionRecord["billingProvider"]>("Manual");
  const [draftExtSubId, setDraftExtSubId] = useState("");

  const [invoiceTarget, setInvoiceTarget] = useState<TenantSubscriptionRecord | null>(null);
  const [invoiceAmount, setInvoiceAmount] = useState("4999");

  const subsTableTitleId = useId();
  const invTableTitleId = useId();
  const searchId = useId();

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPlatformSubscriptions();
      setSubscriptions(data.subscriptions ?? []);
      setInvoices(data.invoices ?? []);
      if (data.webhookStatus) setWebhookStatus(data.webhookStatus);
    } catch (err) {
      showToast(
        "Failed to load subscriptions",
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
        const data = await fetchPlatformSubscriptions();
        if (cancelled) return;
        setSubscriptions(data.subscriptions ?? []);
        setInvoices(data.invoices ?? []);
        if (data.webhookStatus) setWebhookStatus(data.webhookStatus);
      } catch (err) {
        if (!cancelled) {
          showToast(
            "Failed to load subscriptions",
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

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscriptions.filter((s) => {
      if (tierFilter !== "all" && s.tier !== tierFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.organization.toLowerCase().includes(q) ||
        s.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [subscriptions, searchQuery, tierFilter, statusFilter]);

  const paginatedSubscriptions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredSubs.slice(start, start + PAGE_SIZE);
  }, [filteredSubs, page]);

  const openManage = (sub: TenantSubscriptionRecord) => {
    setManaging(sub);
    setDraftTier(sub.tier);
    setDraftStatus(sub.status);
    setDraftRenewalDate(sub.renewalDate);
    setDraftProvider(sub.billingProvider);
    setDraftExtSubId(sub.externalSubId ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managing || saving) return;
    setSaving(true);
    try {
      await updatePlatformSubscription({
        id: managing.id,
        ownerUid: managing.ownerUid,
        organization: managing.organization,
        tier: draftTier,
        status: draftStatus,
        renewalDate: draftRenewalDate,
        billingProvider: draftProvider,
        externalSubId: draftExtSubId,
      });
      await loadSubscriptions();
      showToast(
        "Subscription updated",
        `${managing.organization} synced to ${draftTier} (${draftStatus}).`
      );
      setManaging(null);
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to save subscription",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRecordInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceTarget || saving) return;
    const amount = Number(invoiceAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid invoice amount", undefined, "warning");
      return;
    }
    setSaving(true);
    try {
      await createPlatformInvoice({
        organizationId: invoiceTarget.id,
        ownerUid: invoiceTarget.ownerUid,
        organizationName: invoiceTarget.organization,
        tier: invoiceTarget.tier,
        amountInr: amount,
        status: "Paid",
      });
      await loadSubscriptions();
      showToast("Invoice recorded", `${invoiceTarget.organization} · ${formatINR(amount)}`);
      setInvoiceTarget(null);
    } catch (err) {
      showToast(
        "Invoice creation failed",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleInvoiceStatus = async (
    inv: PlatformInvoiceRecord,
    nextStatus: "Paid" | "Refunded" | "Void"
  ) => {
    if (saving) return;
    setSaving(true);
    try {
      await updatePlatformInvoiceStatus(inv.id, nextStatus);
      await loadSubscriptions();
      showToast("Invoice updated", `${inv.invoiceNumber || inv.id} marked ${nextStatus}.`);
    } catch (err) {
      showToast(
        "Invoice update failed",
        err instanceof Error ? err.message : "Unknown error",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadInvoiceTxt = (inv: PlatformInvoiceRecord) => {
    const id = inv.invoiceNumber || inv.id;
    const text = [
      "AdPilot(e) — Platform Tax Invoice",
      `Invoice ID: ${id}`,
      `Organization: ${inv.organizationName}`,
      `Subscription Tier: ${inv.tier}`,
      `Amount: ${formatINR(inv.amountInr)}`,
      `Provider: ${inv.provider}`,
      `Billing Date: ${inv.billingDate}`,
      `Status: ${inv.status}`,
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${id}.txt`);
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
            Manage tenant plans synced to workspaces, billing webhooks (Stripe / Razorpay), and invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSubscriptions()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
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

      {/* Billing Webhook Integration Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1456db] dark:bg-blue-950/50 dark:text-blue-400">
            <Webhook className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-white">
              Payment Webhooks Endpoint
            </div>
            <div className="mt-0.5 text-slate-500 dark:text-slate-400">
              POST <code className="font-mono">{webhookStatus.endpointPath}?provider=stripe</code> or{" "}
              <code className="font-mono">{webhookStatus.endpointPath}?provider=razorpay</code>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            label={webhookStatus.stripeConfigured ? "Stripe Signed" : "Stripe Secret Unset"}
            variant={webhookStatus.stripeConfigured ? "green" : "slate"}
          />
          <StatusBadge
            label={webhookStatus.razorpayConfigured ? "Razorpay Signed" : "Razorpay Secret Unset"}
            variant={webhookStatus.razorpayConfigured ? "green" : "slate"}
          />
        </div>
      </div>

      {/* Search & Filters */}
      <search>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[220px] flex-1">
            <label htmlFor={searchId} className="sr-only">
              Search tenant subscriptions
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
              placeholder="Search organization or owner email..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 focus:border-[#1456db] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter by tier"
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Tiers</option>
            <option value="Starter Tier">Starter Tier</option>
            <option value="Pro Tier">Pro Tier</option>
            <option value="Agency Suite">Agency Suite</option>
          </select>

          <select
            aria-label="Filter by subscription status"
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
          </select>
        </div>
      </search>

      {/* Subscriptions Table */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={subsTableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
            Tenant Subscriptions
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active, trialing, and past-due accounts synced to tenant workspaces.
          </p>
        </div>

        <div tabIndex={0} role="region" aria-labelledby={subsTableTitleId} className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Organization</th>
                <th className="px-3 py-3">Tier</th>
                <th className="px-3 py-3">Provider</th>
                <th className="px-3 py-3">Renewal Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!loading && paginatedSubscriptions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No tenant subscriptions found.
                  </td>
                </tr>
              ) : null}
              {paginatedSubscriptions.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {sub.organization}
                    </div>
                    {sub.ownerEmail ? (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sub.ownerEmail}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{sub.tier}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {sub.billingProvider}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">
                    {sub.renewalDate}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={sub.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setInvoiceTarget(sub);
                          setInvoiceAmount(
                            sub.tier === "Agency Suite"
                              ? "9999"
                              : sub.tier === "Pro Tier"
                                ? "4999"
                                : "0"
                          );
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        <span>Invoice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openManage(sub)}
                        className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Manage
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredSubs.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Platform Invoices Table */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id={invTableTitleId} className="text-base font-semibold text-slate-900 dark:text-white">
              Platform Invoices
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Recent invoices recorded via billing webhooks or super-admin actions.
            </p>
          </div>
          {invoices.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                downloadAdminCsv(
                  "adpilote-platform-invoices.csv",
                  ["Invoice ID", "Organization", "Tier", "Amount (INR)", "Provider", "Date", "Status"],
                  invoices.map((i) => [
                    i.invoiceNumber || i.id,
                    i.organizationName,
                    i.tier,
                    i.amountInr,
                    i.provider,
                    i.billingDate,
                    i.status,
                  ])
                )
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Invoices CSV</span>
            </button>
          ) : null}
        </div>

        <div tabIndex={0} role="region" aria-labelledby={invTableTitleId} className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Invoice ID</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Tier</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Provider</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-6 text-center text-xs text-slate-500">
                    No platform invoices recorded yet.
                  </td>
                </tr>
              ) : null}
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {inv.invoiceNumber || inv.id}
                  </td>
                  <td className="px-3 py-3 text-slate-700 dark:text-slate-300">
                    {inv.organizationName}
                  </td>
                  <td className="px-3 py-3 text-slate-700 dark:text-slate-300">{inv.tier}</td>
                  <td className="px-3 py-3 font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatINR(inv.amountInr)}
                  </td>
                  <td className="px-3 py-3 text-slate-600 dark:text-slate-400">{inv.provider}</td>
                  <td className="px-3 py-3 tabular-nums text-slate-600 dark:text-slate-400">
                    {inv.billingDate}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      label={inv.status}
                      variant={inv.status === "Paid" ? "green" : "amber"}
                    />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadInvoiceTxt(inv)}
                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        Download
                      </button>
                      {inv.status !== "Refunded" ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleInvoiceStatus(inv, "Refunded")}
                          className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          Refund
                        </button>
                      ) : null}
                      {inv.status !== "Void" ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleInvoiceStatus(inv, "Void")}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          Void
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manage Subscription Dialog */}
      <AdminModal
        open={Boolean(managing)}
        onClose={() => setManaging(null)}
        title={managing ? `Manage Subscription · ${managing.organization}` : "Manage Subscription"}
      >
        {managing ? (
          <form onSubmit={handleSave} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sub-tier"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Subscription Tier
                </label>
                <select
                  id="sub-tier"
                  value={draftTier}
                  onChange={(e) => setDraftTier(e.target.value as SubscriptionTier)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Starter Tier">Starter Tier</option>
                  <option value="Pro Tier">Pro Tier</option>
                  <option value="Agency Suite">Agency Suite</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="sub-status"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Status
                </label>
                <select
                  id="sub-status"
                  value={draftStatus}
                  onChange={(e) =>
                    setDraftStatus(e.target.value as TenantSubscriptionRecord["status"])
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Active">Active</option>
                  <option value="Trialing">Trialing</option>
                  <option value="Past Due">Past Due</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sub-renewal"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Renewal Date
                </label>
                <input
                  id="sub-renewal"
                  type="date"
                  value={draftRenewalDate}
                  onChange={(e) => setDraftRenewalDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="sub-provider"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
                >
                  Billing Provider
                </label>
                <select
                  id="sub-provider"
                  value={draftProvider}
                  onChange={(e) =>
                    setDraftProvider(
                      e.target.value as TenantSubscriptionRecord["billingProvider"]
                    )
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Manual">Manual</option>
                  <option value="Stripe">Stripe</option>
                  <option value="Razorpay">Razorpay</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="sub-external-id"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                External Subscription ID (optional)
              </label>
              <input
                id="sub-external-id"
                type="text"
                value={draftExtSubId}
                onChange={(e) => setDraftExtSubId(e.target.value)}
                placeholder="sub_... or sub_rzp_..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManaging(null)}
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
          </form>
        ) : null}
      </AdminModal>

      {/* Record Invoice Dialog */}
      <AdminModal
        open={Boolean(invoiceTarget)}
        onClose={() => setInvoiceTarget(null)}
        title={invoiceTarget ? `Record Invoice · ${invoiceTarget.organization}` : "Record Invoice"}
      >
        {invoiceTarget ? (
          <form onSubmit={handleRecordInvoice} className="space-y-3.5 text-xs">
            <div>
              <label
                htmlFor="inv-amount"
                className="mb-1 block font-semibold text-slate-700 dark:text-slate-300"
              >
                Amount (INR ₹)
              </label>
              <input
                id="inv-amount"
                type="number"
                min={1}
                required
                autoFocus
                value={invoiceAmount}
                onChange={(e) => setInvoiceAmount(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInvoiceTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8] disabled:opacity-60"
              >
                {saving ? "Recording..." : "Record Paid Invoice"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminModal>
    </div>
  );
}

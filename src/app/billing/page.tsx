"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Download, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { downloadInvoicePdf } from "@/lib/billing/pdf";
import { formatINR } from "@/lib/format";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";

const PLAN_LABELS: Record<"free" | "pro" | "agency", string> = {
  free: "Free Starter Plan",
  pro: "Pro Growth Plan",
  agency: "Agency Workspace Plan",
};

export default function BillingPlansPage() {
  const {
    clients,
    adAccounts,
    teamMembers,
    selectedAgency,
    subscriptionPlan,
    organizationQuota,
    tenantInvoices,
    workspacePreferences,
    updateWorkspacePreferences,
    showToast,
  } = useAdPilot();

  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [paymentLabelDraft, setPaymentLabelDraft] = useState(
    workspacePreferences?.paymentMethodLabel ?? ""
  );
  const [gstinDraft, setGstinDraft] = useState(workspacePreferences?.gstin ?? "");
  const [billingEmailDraft, setBillingEmailDraft] = useState(
    workspacePreferences?.billingEmail ?? ""
  );

  const savedPaymentMethod = workspacePreferences?.paymentMethodLabel?.trim() ?? "";
  const savedGstin = workspacePreferences?.gstin?.trim() ?? "";
  const savedBillingEmail = workspacePreferences?.billingEmail?.trim() ?? "";

  const invoices = tenantInvoices.map((inv) => ({
    id: inv.invoiceNumber || inv.id,
    date: inv.billingDate,
    plan: inv.tier,
    amount: formatINR(inv.amountInr),
    status: inv.status,
  }));

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Billing &amp; Plans
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage your {selectedAgency} subscription tier, client workspace quota, and invoices.
          </p>
        </div>

        <Link
          href="/billing/plans"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <CreditCard className="h-3.5 w-3.5" />
          <span>Upgrade Plan</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-blue-900/60 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1456db] dark:text-blue-400">
              CURRENT PLAN
            </span>
            <StatusBadge label="Active" />
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
            {PLAN_LABELS[subscriptionPlan ?? "agency"]}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Isolated client workspaces, Meta ad accounts, AI Assistant, and Automated Guardrail
            Engine.
          </p>
          <ul className="mt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {clients.filter((c) => !c.hidden).length}
                {organizationQuota ? ` / ${organizationQuota.clientLimit}` : ""} client workspace(s) active
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {adAccounts.filter((a) => !a.hidden).length}
                {organizationQuota ? ` / ${organizationQuota.metaAccountLimit}` : ""} Meta ad account(s) connected
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {teamMembers.length}
                {organizationQuota ? ` / ${organizationQuota.seatLimit}` : ""} team seat(s) active
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Payment Method
          </h2>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                {savedPaymentMethod || "No payment method added"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {savedPaymentMethod || savedGstin || savedBillingEmail
                  ? [
                      savedGstin ? `GSTIN: ${savedGstin}` : null,
                      savedBillingEmail ? `Invoices -> ${savedBillingEmail}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Billing profile saved for tax invoices."
                  : "Add a billing card, UPI reference, or GSTIN for tax invoices."}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPaymentLabelDraft(savedPaymentMethod);
                setGstinDraft(savedGstin);
                setBillingEmailDraft(savedBillingEmail);
                setBillingModalOpen(true);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {savedPaymentMethod ? "Edit Details" : "Add Method"}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Invoice History
          </h2>
          <Link
            href="/billing/history"
            className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
          >
            View All Invoices →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Invoice ID</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Description</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No invoices recorded yet.
                  </td>
                </tr>
              ) : null}
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 dark:text-white">
                    {inv.id}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{inv.date}</td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{inv.plan}</td>
                  <td className="px-3 py-3.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                    {inv.amount}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge
                      label={inv.status}
                      variant={inv.status === "Paid" ? "green" : "amber"}
                    />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        downloadInvoicePdf({
                          invoiceId: inv.id,
                          agencyName: selectedAgency,
                          billingDate: inv.date,
                          planName: inv.plan,
                          amountLabel: inv.amount,
                          status: inv.status,
                          gstin: savedGstin || undefined,
                          billingEmail: savedBillingEmail || undefined,
                        });
                        showToast(`Downloaded ${inv.id}.pdf`, `${inv.plan} · ${inv.date}`);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download PDF</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {billingModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateWorkspacePreferences({
                paymentMethodLabel: paymentLabelDraft.trim(),
                gstin: gstinDraft.trim().toUpperCase(),
                billingEmail: billingEmailDraft.trim(),
              });
              setBillingModalOpen(false);
              showToast("Billing profile saved", "Tax invoice details updated for your workspace.");
            }}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Billing Profile &amp; Payment Reference
              </h3>
              <button
                type="button"
                onClick={() => setBillingModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Payment Method Label (Card / UPI)
                </label>
                <input
                  value={paymentLabelDraft}
                  onChange={(e) => setPaymentLabelDraft(e.target.value)}
                  placeholder="e.g., HDFC Corporate Visa •••• 4242 or agency@upi"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Customer GSTIN (for PDF tax invoices)
                </label>
                <input
                  value={gstinDraft}
                  onChange={(e) => setGstinDraft(e.target.value)}
                  placeholder="e.g., 27AABCU9603R1ZM"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs uppercase text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Billing / Accounts Email
                </label>
                <input
                  type="email"
                  value={billingEmailDraft}
                  onChange={(e) => setBillingEmailDraft(e.target.value)}
                  placeholder="accounts@agency.in"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBillingModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Save Billing Details
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

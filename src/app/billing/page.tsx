"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Download } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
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
    showToast,
  } = useAdPilot();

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
              <span>{clients.length} client workspace(s) active</span>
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
                No payment method added
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Add a billing card or UPI mandate when upgrading to a paid tier.
              </div>
            </div>
            <button
              type="button"
              onClick={() => showToast("Add payment method", "Connect billing in Workspace Settings.")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Add Method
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
                      onClick={() => showToast(`Downloaded ${inv.id}.pdf (Prototype)`)}
                      className="inline-flex items-center gap-1 font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

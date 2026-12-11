"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { formatINR } from "@/lib/format";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";

interface InvoiceRecord {
  id: string;
  billingDate: string;
  plan: string;
  status: string;
  amount: string;
}

const PAGE_SIZE = 10;

export default function PaymentHistoryPage() {
  const { selectedAgency, tenantInvoices, showToast } = useAdPilot();
  const [page, setPage] = useState(1);

  const invoices: InvoiceRecord[] = useMemo(
    () =>
      tenantInvoices.map((inv) => ({
        id: inv.invoiceNumber || inv.id,
        billingDate: inv.billingDate,
        plan: inv.tier,
        status: inv.status,
        amount: formatINR(inv.amountInr),
      })),
    [tenantInvoices]
  );

  const paginatedInvoices = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return invoices.slice(start, start + PAGE_SIZE);
  }, [invoices, page]);

  const handleDownloadInvoice = (invoice: InvoiceRecord) => {
    const summary = [
      "AdPilot(e) — GST-Compliant Tax Invoice",
      `Invoice ID: ${invoice.id}`,
      `Billed To: ${selectedAgency}`,
      `Billing Date: ${invoice.billingDate}`,
      `Plan: ${invoice.plan}`,
      `Amount Paid: ${invoice.amount} (incl. 18% GST)`,
      `Status: ${invoice.status}`,
    ].join("\n");

    const blob = new Blob([summary], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${invoice.id}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Downloaded ${invoice.id}`, `${invoice.plan} · ${invoice.billingDate}`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Payment History &amp; Invoices
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Download GST-compliant invoices for your AdPilot(e) subscription.
          </p>
        </div>

        <Link
          href="/billing"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Billing</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Invoices
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Billing statements for {selectedAgency}.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Invoice ID</th>
                <th className="px-3 py-3">Billing Date</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    No invoices recorded yet.
                  </td>
                </tr>
              ) : null}
              {paginatedInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 dark:text-white">
                    {inv.id}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {inv.billingDate}
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{inv.plan}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge
                      label={inv.status}
                      variant={inv.status === "Paid" ? "green" : "amber"}
                    />
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadInvoice(inv)}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Download PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={invoices.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

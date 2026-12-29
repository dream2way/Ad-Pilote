"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Mail } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { downloadWhiteLabelReportPdf } from "@/lib/billing/pdf";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { calculateCpl, downloadCSV, formatExactINR, formatIndianNumber, roundCurrency } from "@/lib/format";

function ReportPreviewContent() {
  const searchParams = useSearchParams();
  const reportId = searchParams.get("reportId");
  const { reports, clients, campaigns, selectedAgency, showToast, sendReportEmail } = useAdPilot();

  const report = reports.find((r) => r.id === reportId) ?? reports[0];
  const matchedClient =
    report && report.clientId !== "all"
      ? clients.find((c) => c.id === report.clientId)
      : undefined;

  const clientCampaigns = matchedClient
    ? campaigns.filter((c) => c.clientId === matchedClient.id)
    : campaigns;

  const adSpend = roundCurrency(
    matchedClient
      ? matchedClient.totalSpend
      : clients.reduce((sum, c) => sum + c.totalSpend, 0)
  );
  const leads = matchedClient
    ? matchedClient.totalLeads
    : clients.reduce((sum, c) => sum + c.totalLeads, 0);
  const cpl = matchedClient
    ? matchedClient.blendedCpl
    : calculateCpl(adSpend, leads);
  const roas = matchedClient
    ? matchedClient.roas
    : (() => {
        const roasSpend = clientCampaigns.reduce(
          (sum, c) => (c.roas > 0 ? sum + c.spent : sum),
          0
        );
        return roasSpend > 0
          ? Number(
              (
                clientCampaigns.reduce(
                  (sum, c) => (c.roas > 0 ? sum + c.spent * c.roas : sum),
                  0
                ) / roasSpend
              ).toFixed(2)
            )
          : 0;
      })();

  const clientTitle = matchedClient?.name ?? selectedAgency;
  const recipientEmail = matchedClient?.email ?? clients.find((c) => c.email)?.email ?? "";
  const periodLabel = report?.dateRange ?? "Current Period";
  const cardHeadline = report?.title ?? `${clientTitle} — Meta Ads Report`;

  const handleDownload = () => {
    if (report?.format === "CSV" || report?.format === "Excel (.xlsx)") {
      downloadCSV(
        `adpilote-${clientTitle.toLowerCase().replace(/\s+/g, "-")}-report.csv`,
        ["Campaign", "Client", "Objective", "Status", "Spend (INR)", "Results", "CPL", "ROAS"],
        clientCampaigns.map((c) => [
          c.name,
          c.clientName,
          c.objective,
          c.status,
          c.spent,
          c.results,
          c.cpl,
          `${c.roas}x`,
        ])
      );
      showToast("Report exported", `Downloaded ${report.format} metrics for ${clientTitle}.`);
      return;
    }

    downloadWhiteLabelReportPdf({
      title: cardHeadline,
      agencyName: selectedAgency,
      clientName: clientTitle,
      periodLabel,
      adSpendLabel: formatExactINR(adSpend),
      leadsLabel: formatIndianNumber(leads),
      cplLabel: cpl > 0 ? formatExactINR(cpl) : "-",
      roasLabel: `${roas}x`,
      campaigns: clientCampaigns.map((c) => ({
        name: c.name,
        status: c.status,
        spentLabel: formatExactINR(c.spent),
        results: c.results,
        cplLabel: c.cpl > 0 ? formatExactINR(c.cpl) : "-",
      })),
    });
    showToast("PDF report downloaded", `Saved white-label PDF for ${clientTitle}.`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Report Preview — {clientTitle} ({periodLabel})
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            White-background client presentation layout with {selectedAgency} / AdPilot(e) branding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!recipientEmail) {
                showToast(
                  "No recipient email configured",
                  "Add an email address on the client profile before emailing reports."
                );
                return;
              }
              sendReportEmail(cardHeadline, recipientEmail);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Email to Client</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {report?.format === "CSV"
                ? "Download CSV"
                : report?.format === "Excel (.xlsx)"
                  ? "Download Excel"
                  : "Download PDF"}
            </span>
          </button>
        </div>
      </div>

      {/* White-background client presentation sheet */}
      <div className="max-w-3xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">{cardHeadline}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Prepared by {selectedAgency} · Powered by AdPilot(e)
            </p>
          </div>

          <span className="rounded-full bg-[#eef4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#1456db]">
            Client Report
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Ad Spend</div>
            <div className="mt-1 text-base font-bold tabular-nums text-slate-900">
              {formatExactINR(adSpend)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Leads</div>
            <div className="mt-1 text-base font-bold tabular-nums text-slate-900">
              {formatIndianNumber(leads)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">CPL</div>
            <div className="mt-1 text-base font-bold tabular-nums text-slate-900">
              {cpl ? formatExactINR(cpl) : "—"}
            </div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">ROAS</div>
            <div className="mt-1 text-base font-bold tabular-nums text-[#1456db]">
              {roas.toFixed(1)}x
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ReportPreviewPage() {
  return (
    <Suspense fallback={null}>
      <ReportPreviewContent />
    </Suspense>
  );
}

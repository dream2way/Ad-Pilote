"use client";

import React, { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Coins, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { AIInsightsTabs } from "@/components/AIInsightsTabs";
import { analyzeCampaignDiagnostics, analyzeCplAndLeadQuality } from "@/lib/ai/engine";
import { formatExactINR } from "@/lib/format";
import { recordAutomatedAuditRun } from "@/lib/telemetry/client";

export default function AICampaignAnalysisPage() {
  const {
    filteredCampaigns,
    filteredAdSets,
    filteredAds,
    filteredLeads,
    appliedDiagnosticIds,
    applyDiagnosticFix,
  } = useAdPilot();

  const summary = useMemo(
    () => analyzeCampaignDiagnostics(filteredCampaigns, appliedDiagnosticIds),
    [filteredCampaigns, appliedDiagnosticIds]
  );
  const qualityReport = useMemo(
    () =>
      analyzeCplAndLeadQuality({
        campaigns: filteredCampaigns,
        adSets: filteredAdSets,
        ads: filteredAds,
        leads: filteredLeads,
      }),
    [filteredCampaigns, filteredAdSets, filteredAds, filteredLeads]
  );
  const diagnostics = summary.rows;
  const fatigueCount = summary.fatigueCount;
  const avgScore = summary.avgScore;
  const lastAuditedCountRef = useRef<number>(0);

  useEffect(() => {
    if (diagnostics.length > 0 && diagnostics.length !== lastAuditedCountRef.current) {
      lastAuditedCountRef.current = diagnostics.length;
      void recordAutomatedAuditRun(diagnostics.length, 16);
    }
  }, [diagnostics.length]);

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Live AI Campaign Diagnostics: Calculated directly from your synced Meta spend, CPL, CTR, and frequency metrics." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Campaign Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Deep diagnostic breakdown of audience fatigue, creative CTR decay, and conversion
            efficiency.
          </p>
        </div>

        <Link
          href="/ai-assistant"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span>Open AI Chat</span>
        </Link>
      </div>

      <AIInsightsTabs active="analysis" />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Portfolio Health Score"
          value={diagnostics.length > 0 ? `${avgScore} / 100` : "—"}
          valueColor="blue"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <KpiCard
          label="Wasted Spend Detected"
          value={formatExactINR(summary.wastedSpend)}
          icon={<Coins className="h-4 w-4" />}
        />
        <KpiCard
          label="Creative Fatigue Alerts"
          value={`${fatigueCount} Ad(s)`}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <KpiCard
          label="Campaigns Audited"
          value={String(diagnostics.length)}
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      {/* AI CPL & Lead Quality Coach */}
      {diagnostics.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Why CPL Got Loose &amp; Lead Quality Dropped
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {qualityReport.headline}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {qualityReport.issues.length === 0 ? (
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                  No major CPL or targeting leaks detected across your current campaigns.
                </div>
              ) : (
                qualityReport.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {issue.title}
                      </span>
                      <StatusBadge
                        label={
                          issue.severity === "critical"
                            ? "Critical Leak"
                            : issue.severity === "warning"
                              ? "Warning"
                              : "Opportunity"
                        }
                        variant={
                          issue.severity === "critical"
                            ? "red"
                            : issue.severity === "warning"
                              ? "amber"
                              : "green"
                        }
                      />
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {issue.cause}
                    </p>
                    <div className="mt-2 rounded-lg bg-white px-2.5 py-2 text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      <strong className="font-semibold text-[#1456db] dark:text-blue-400">
                        How to fix:
                      </strong>{" "}
                      {issue.fix}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Playbook: Good Leads at Low CPL
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Step-by-step optimizations tailored to your active Meta campaigns.
            </p>

            <ol className="mt-4 space-y-3">
              {qualityReport.guideSteps.map((step) => (
                <li
                  key={step.step}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {step.step}. {step.title}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {step.expectedImpact}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {step.action}
                  </p>
                </li>
              ))}
            </ol>

            <Link
              href="/ai-assistant"
              className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ask AdPilot AI for Custom Fixes</span>
            </Link>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Campaign Diagnostic Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            AI-scored efficiency across active Meta campaigns.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Campaign</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">AI Score</th>
                <th className="px-3 py-3">Primary Finding</th>
                <th className="px-3 py-3">Estimated Impact</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {diagnostics.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <Link
                      href={`/campaigns/detail?id=${row.id}`}
                      className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                    >
                      {row.campaign}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{row.client}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={row.score} variant={row.scoreTone} />
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">{row.finding}</td>
                  <td className="px-3 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                    {row.impact}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {appliedDiagnosticIds.includes(row.id) ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        <span>Applied</span>
                      </span>
                    ) : row.actionType === "inspect" ? (
                      <Link
                        href={`/campaigns/detail?id=${row.id}`}
                        className="inline-flex rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        Inspect
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          applyDiagnosticFix(row.id, row.campaign, {
                            actionType: row.actionType,
                            suggestedDailyBudget: row.suggestedDailyBudget,
                          })
                        }
                        className="rounded-lg bg-[#1456db] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                      >
                        {row.actionLabel}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {diagnostics.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No AI diagnostics for the selected client or ad account filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PaginationBar total={diagnostics.length} />
      </div>
    </div>
  );
}

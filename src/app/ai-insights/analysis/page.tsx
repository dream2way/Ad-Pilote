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
import { analyzeCampaignDiagnostics } from "@/lib/ai/engine";
import { formatExactINR } from "@/lib/format";
import { recordAutomatedAuditRun } from "@/lib/telemetry/client";

export default function AICampaignAnalysisPage() {
  const { filteredCampaigns, appliedDiagnosticIds, applyDiagnosticFix } = useAdPilot();

  const summary = useMemo(
    () => analyzeCampaignDiagnostics(filteredCampaigns, appliedDiagnosticIds),
    [filteredCampaigns, appliedDiagnosticIds]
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

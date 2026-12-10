"use client";

import React, { useMemo } from "react";
import { Check, Sparkles } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AIInsightsTabs } from "@/components/AIInsightsTabs";
import { cn } from "@/lib/format";

export default function AIRecommendationsPage() {
  const {
    recommendations,
    selectedClientId,
    applyRecommendation,
    dismissRecommendation,
    refreshRecommendations,
  } = useAdPilot();

  const visibleRecommendations = useMemo(() => {
    if (selectedClientId === "all") return recommendations;
    return recommendations.filter((rec) => rec.clientId === selectedClientId);
  }, [recommendations, selectedClientId]);

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Live AI Optimization Scan: Recommendations are generated from your connected Meta campaigns, ad sets, and creative performance." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review, apply, or dismiss prioritized optimization opportunities across your Meta
            accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshRecommendations}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Refresh AI Scan</span>
        </button>
      </div>

      <AIInsightsTabs active="recommendations" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visibleRecommendations.length === 0 ? (
          <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            No AI recommendations yet. Connect a Meta ad account or create campaigns to run AI
            optimization scans.
          </div>
        ) : null}
        {visibleRecommendations.map((rec) => (
          <div
            key={rec.id}
            className={cn(
              "flex flex-col justify-between rounded-xl border bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:bg-slate-900",
              rec.status === "Dismissed"
                ? "border-slate-200 opacity-60 dark:border-slate-800"
                : "border-orange-200/90 dark:border-amber-900/60"
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {rec.title}
                </h2>
                <StatusBadge
                  label={
                    rec.status === "Applied"
                      ? "Approved"
                      : rec.status === "Dismissed"
                        ? "Dismissed"
                        : "AI Estimate"
                  }
                  variant={
                    rec.status === "Applied"
                      ? "green"
                      : rec.status === "Dismissed"
                        ? "slate"
                        : "peach"
                  }
                />
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  <strong className="font-semibold text-slate-900 dark:text-white">Problem:</strong>{" "}
                  {rec.problem}
                </p>
                <p>
                  <strong className="font-semibold text-slate-900 dark:text-white">Metric:</strong>{" "}
                  {rec.metric}
                </p>
                <p>
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    Suggested Action:
                  </strong>{" "}
                  {rec.suggestedAction}
                </p>
              </div>

              <p className="mt-3 text-xs font-semibold text-amber-700 dark:text-amber-400">
                {rec.estimateSummary}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={rec.status !== "Pending"}
                onClick={() => dismissRecommendation(rec.id)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Dismiss
              </button>
              <button
                type="button"
                disabled={rec.status !== "Pending"}
                onClick={() => applyRecommendation(rec.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
                  rec.status === "Applied"
                    ? "bg-emerald-600 text-white"
                    : "bg-[#1456db] text-white hover:bg-[#1148b8] disabled:opacity-50"
                )}
              >
                {rec.status === "Applied" ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Applied</span>
                  </>
                ) : (
                  <span>Apply Recommendation</span>
                )}
              </button>
            </div>
          </div>
        ))}
        {visibleRecommendations.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-200/90 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            No AI recommendations for the selected client. Click Refresh AI Scan to re-check.
          </div>
        ) : null}
      </div>
    </div>
  );
}

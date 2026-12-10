"use client";

import React from "react";
import { ArrowLeftRight, Download } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { AnalyticsSubNav, type AnalyticsTabKey } from "@/components/AnalyticsSubNav";
import { DateRangePicker } from "@/components/DateRangePicker";
import { cn } from "@/lib/format";

interface AnalyticsHeaderProps {
  title: string;
  subtitle: string;
  activeTab: AnalyticsTabKey;
  onExportCsv: () => void;
}

export function AnalyticsHeader({
  title,
  subtitle,
  activeTab,
  onExportCsv,
}: AnalyticsHeaderProps) {
  const { comparePrevPeriod, setComparePrevPeriod, showToast } = useAdPilot();

  const handleCompare = () => {
    const next = !comparePrevPeriod;
    setComparePrevPeriod(next);
    showToast(next ? "Comparing vs previous 30 days" : "Comparison disabled");
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker />
          <button
            type="button"
            onClick={handleCompare}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition",
              comparePrevPeriod
                ? "border-blue-300 bg-[#eef4ff] text-[#1456db] dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-400"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            )}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Compare Period</span>
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <AnalyticsSubNav active={activeTab} />
    </>
  );
}

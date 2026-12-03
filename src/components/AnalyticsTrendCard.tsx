"use client";

import React from "react";
import { useAdPilot } from "@/context/AdPilotContext";
import { TrendChart } from "@/components/ui/TrendChart";
import { PERFORMANCE_TREND_30D } from "@/lib/seed-data";
import type { DailyMetricPoint } from "@/lib/types";

interface AnalyticsTrendCardProps {
  title: string;
  primary: {
    label: string;
    color: string;
    getValue: (pt: DailyMetricPoint) => number;
    formatValue: (val: number) => string;
  };
  secondary: {
    label: string;
    color: string;
    getValue: (pt: DailyMetricPoint) => number;
    formatValue: (val: number) => string;
  };
}

export function AnalyticsTrendCard({ title, primary, secondary }: AnalyticsTrendCardProps) {
  const { comparePrevPeriod } = useAdPilot();

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
          {comparePrevPeriod ? "30-Day vs Prev." : "30-Day Window"}
        </span>
      </div>

      <TrendChart
        data={PERFORMANCE_TREND_30D}
        showAxes={false}
        height={180}
        primary={primary}
        secondary={secondary}
      />
    </div>
  );
}

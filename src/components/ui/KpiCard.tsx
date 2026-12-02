import React from "react";
import { Info, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/format";

interface KpiCardProps {
  label: string;
  value: string;
  badge?: string;
  badgeTone?: "green" | "amber" | "red" | "blue";
  badgeTrend?: "up" | "down" | "none";
  subtitle?: string;
  valueColor?: "default" | "blue";
  icon?: React.ReactNode;
  tooltip?: string;
}

const BADGE_CLASSES = {
  green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  red: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
};

export function KpiCard({
  label,
  value,
  badge,
  badgeTone = "green",
  badgeTrend = "none",
  subtitle = "Sample period",
  valueColor = "default",
  icon,
  tooltip,
}: KpiCardProps) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300/90 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span title={tooltip} className="text-slate-400 dark:text-slate-500">
          {icon ?? <Info className="h-3.5 w-3.5" />}
        </span>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span
          className={cn(
            "tabular-nums text-[22px] font-bold tracking-tight leading-none",
            valueColor === "blue"
              ? "text-[#1456db] dark:text-blue-400"
              : "text-slate-900 dark:text-slate-50"
          )}
        >
          {value}
        </span>

        {badge ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
              BADGE_CLASSES[badgeTone]
            )}
          >
            {badgeTrend === "up" ? <TrendingUp className="h-3 w-3" /> : null}
            {badgeTrend === "down" ? <TrendingDown className="h-3 w-3" /> : null}
            {badge}
          </span>
        ) : null}
      </div>

      {subtitle ? (
        <p className="mt-2 text-[11.5px] text-slate-500 dark:text-slate-400">{subtitle}</p>
      ) : null}
    </div>
  );
}

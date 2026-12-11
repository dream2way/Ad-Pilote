"use client";

import React, { useId, useState } from "react";
import type { Campaign, DailyMetricPoint } from "@/lib/types";
import { formatFullDate } from "@/lib/date-range";
import { formatExactINR, formatIndianNumber } from "@/lib/format";

interface SeriesConfig {
  label: string;
  color: string;
  fillColor?: string;
  getValue: (pt: DailyMetricPoint) => number;
  formatValue: (val: number) => string;
}

interface TrendChartProps {
  data: DailyMetricPoint[];
  primary: SeriesConfig;
  secondary?: SeriesConfig;
  height?: number;
  yAxisLabels?: string[];
  showAxes?: boolean;
}

export function TrendChart({
  data,
  primary,
  secondary,
  height = 220,
  yAxisLabels,
  showAxes = true,
}: TrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const gradientId = useId();

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400"
        style={{ height }}
      >
        No performance trend data available yet. Connect a Meta ad account or create a campaign to
        track metrics.
      </div>
    );
  }

  const width = 680;
  const padLeft = showAxes ? 54 : 12;
  const padRight = 16;
  const padTop = 16;
  const padBottom = showAxes ? 28 : 12;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const primaryVals = data.map(primary.getValue);
  const maxPrimary = Math.max(...primaryVals, 1) * 1.12;
  const minPrimary = Math.min(...primaryVals, 0) * 0.65;

  const secondaryVals = secondary ? data.map(secondary.getValue) : [];
  const maxSecondary = secondary ? Math.max(...secondaryVals, 1) * 1.15 : 1;
  const minSecondary = secondary ? Math.min(...secondaryVals, 0) * 0.65 : 0;

  const xAt = (i: number) =>
    padLeft + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);

  const yPrimary = (v: number) => {
    const ratio = (v - minPrimary) / Math.max(maxPrimary - minPrimary, 1e-6);
    return padTop + plotH - ratio * plotH;
  };

  const ySecondary = (v: number) => {
    const ratio = (v - minSecondary) / Math.max(maxSecondary - minSecondary, 1e-6);
    return padTop + plotH - ratio * plotH;
  };

  const primaryPath = data
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yPrimary(primary.getValue(pt)).toFixed(1)}`)
    .join(" ");

  const primaryAreaPath =
    primaryPath +
    ` L ${xAt(data.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const secondaryPath = secondary
    ? data
        .map(
          (pt, i) =>
            `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${ySecondary(secondary.getValue(pt)).toFixed(1)}`
        )
        .join(" ")
    : "";

  const gridLines = [0, 0.25, 0.5, 0.75, 1];
  const computedYLabels = gridLines.map((step) => {
    const val = minPrimary + step * (maxPrimary - minPrimary);
    return primary.formatValue(Math.round(val * 100) / 100);
  });
  const xTickStep = Math.max(1, Math.ceil((data.length - 1) / 5));

  return (
    <div className="relative w-full select-none">
      {/* Legend */}
      <div className="mb-3 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: primary.color }}
          />
          <span>{primary.label}</span>
        </div>
        {secondary ? (
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: secondary.color }}
            />
            <span>{secondary.label}</span>
          </div>
        ) : null}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full overflow-visible"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primary.color} stopOpacity="0.16" />
              <stop offset="100%" stopColor={primary.color} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal dashed grid lines */}
          {gridLines.map((step, idx) => {
            const y = padTop + plotH - step * plotH;
            const label = yAxisLabels?.[idx] ?? computedYLabels[idx];
            return (
              <g key={step}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                {showAxes && label ? (
                  <text
                    x={padLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] dark:fill-slate-500"
                  >
                    {label}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* Area fill */}
          <path d={primaryAreaPath} fill={`url(#${gradientId})`} />

          {/* Secondary Line */}
          {secondary ? (
            <path
              d={secondaryPath}
              fill="none"
              stroke={secondary.color}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Primary Line */}
          <path
            d={primaryPath}
            fill="none"
            stroke={primary.color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hover vertical line */}
          {hoverIdx !== null ? (
            <line
              x1={xAt(hoverIdx)}
              y1={padTop}
              x2={xAt(hoverIdx)}
              y2={padTop + plotH}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          ) : null}

          {/* Data points & X-axis labels */}
          {data.map((pt, i) => {
            const cx = xAt(i);
            const cy1 = yPrimary(primary.getValue(pt));
            const cy2 = secondary ? ySecondary(secondary.getValue(pt)) : null;
            const showLabel =
              showAxes &&
              (data.length <= 6 ||
                i === 0 ||
                i === data.length - 1 ||
                (i % xTickStep === 0 && data.length - 1 - i >= Math.ceil(xTickStep / 2)));

            return (
              <g key={pt.isoDate || pt.date}>
                {secondary && cy2 !== null ? (
                  <circle
                    cx={cx}
                    cy={cy2}
                    r={hoverIdx === i ? 4.5 : 3}
                    fill={secondary.color}
                    stroke="#fff"
                    strokeWidth="1.5"
                  />
                ) : null}
                <circle
                  cx={cx}
                  cy={cy1}
                  r={hoverIdx === i ? 5 : 3.2}
                  fill={primary.color}
                  stroke="#fff"
                  strokeWidth="1.5"
                />
                {showLabel ? (
                  <text
                    x={cx}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] dark:fill-slate-500"
                  >
                    {pt.date}
                  </text>
                ) : null}

                {/* Invisible wide hover target */}
                <rect
                  x={cx - plotW / (data.length * 2)}
                  y={padTop}
                  width={plotW / data.length}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>

        {/* Interactive Tooltip */}
        {hoverIdx !== null && data[hoverIdx] ? (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
            style={{
              left: `${Math.min(72, Math.max(6, (hoverIdx / Math.max(data.length - 1, 1)) * 84))}%`,
            }}
          >
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              {data[hoverIdx].isoDate ? formatFullDate(data[hoverIdx].isoDate) : data[hoverIdx].date}
            </div>
            <div className="mt-1 flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: primary.color }}
              />
              <span>{primary.label}:</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                {primary.formatValue(primary.getValue(data[hoverIdx]))}
              </span>
            </div>
            {secondary ? (
              <div className="mt-0.5 flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: secondary.color }}
                />
                <span>{secondary.label}:</span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {secondary.formatValue(secondary.getValue(data[hoverIdx]))}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function OverviewTrendChart({
  data,
  campaigns = [],
  activeTab,
}: {
  data: DailyMetricPoint[];
  campaigns?: Campaign[];
  activeTab: "Spend & Leads" | "CPL & ROAS" | "Reach & Impressions" | "Campaigns";
}) {
  if (activeTab === "CPL & ROAS") {
    return (
      <TrendChart
        data={data}
        primary={{
          label: "Cost Per Lead (₹)",
          color: "#0f4c81",
          getValue: (d) => d.cpl,
          formatValue: (v) => formatExactINR(v),
        }}
        secondary={{
          label: "ROAS (x)",
          color: "#0ea5e9",
          getValue: (d) => d.roas,
          formatValue: (v) => `${v.toFixed(1)}x`,
        }}
      />
    );
  }
  if (activeTab === "Reach & Impressions") {
    return (
      <TrendChart
        data={data}
        primary={{
          label: "Impressions",
          color: "#0f4c81",
          getValue: (d) => d.impressions,
          formatValue: (v) => formatIndianNumber(v),
        }}
        secondary={{
          label: "Reach",
          color: "#0ea5e9",
          getValue: (d) => d.reach,
          formatValue: (v) => formatIndianNumber(v),
        }}
      />
    );
  }
  if (activeTab === "Campaigns") {
    const topCampaigns = [...campaigns]
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 6);
    if (topCampaigns.length === 0) {
      return (
        <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
          No campaigns available to compare yet.
        </div>
      );
    }
    const maxSpend = Math.max(...topCampaigns.map((c) => c.spent), 1);
    return (
      <div className="space-y-3 py-1">
        {topCampaigns.map((camp) => {
          const widthPct = Math.max(4, Math.round((camp.spent / maxSpend) * 100));
          return (
            <div key={camp.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {camp.name}
                </span>
                <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-300">
                  {formatExactINR(camp.spent)} · {camp.results} {camp.resultsUnit}
                  {camp.cpl > 0 ? ` (${formatExactINR(camp.cpl)} CPL)` : ""}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#1456db] transition-all"
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <TrendChart
      data={data}
      primary={{
        label: "Ad Spend (₹)",
        color: "#0f4c81",
        getValue: (d) => d.spend,
        formatValue: (v) => formatExactINR(v),
      }}
      secondary={{
        label: "Leads Generated",
        color: "#0ea5e9",
        getValue: (d) => d.leads,
        formatValue: (v) => `${v} leads`,
      }}
    />
  );
}

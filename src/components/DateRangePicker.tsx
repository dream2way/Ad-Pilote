"use client";

import React, { useState } from "react";
import { Calendar, ChevronDown, Loader2 } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { DATE_RANGE_OPTIONS, resolveDateWindow } from "@/lib/date-range";
import type { DateRangePreset } from "@/lib/types";

export function DateRangePicker() {
  const { dateRangeSelection, setDateRangeSelection, syncingInsights } = useAdPilot();
  const resolved = resolveDateWindow(dateRangeSelection);

  const [customOpen, setCustomOpen] = useState(dateRangeSelection.preset === "custom");
  const [sinceDraft, setSinceDraft] = useState(dateRangeSelection.since || resolved.since);
  const [untilDraft, setUntilDraft] = useState(dateRangeSelection.until || resolved.until);

  const handlePresetChange = (preset: DateRangePreset) => {
    if (preset === "custom") {
      setSinceDraft(dateRangeSelection.since || resolved.since);
      setUntilDraft(dateRangeSelection.until || resolved.until);
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    setDateRangeSelection({ preset });
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sinceDraft || !untilDraft) return;
    setDateRangeSelection({
      preset: "custom",
      since: sinceDraft,
      until: untilDraft,
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Calendar className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
        <select
          value={customOpen ? "custom" : dateRangeSelection.preset}
          onChange={(e) => handlePresetChange(e.target.value as DateRangePreset)}
          aria-label="Date Range"
          className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {DATE_RANGE_OPTIONS.map((opt) => (
            <option key={opt.preset} value={opt.preset}>
              {opt.preset === dateRangeSelection.preset && !customOpen
                ? resolved.label
                : opt.label}
            </option>
          ))}
        </select>
        {syncingInsights ? (
          <Loader2 className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 animate-spin text-[#1456db]" />
        ) : (
          <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
        )}
      </div>

      {customOpen ? (
        <form onSubmit={handleApplyCustom} className="flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            aria-label="Start date"
            value={sinceDraft}
            max={untilDraft}
            onChange={(e) => setSinceDraft(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            aria-label="End date"
            value={untilDraft}
            min={sinceDraft}
            onChange={(e) => setUntilDraft(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#1456db] px-3 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Apply
          </button>
        </form>
      ) : null}
    </div>
  );
}

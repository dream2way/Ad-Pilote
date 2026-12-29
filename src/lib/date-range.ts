import type { DateRangePreset, DateRangeSelection } from "@/lib/types";

export const DATE_RANGE_OPTIONS: Array<{ preset: DateRangePreset; label: string }> = [
  { preset: "today", label: "Today" },
  { preset: "yesterday", label: "Yesterday" },
  { preset: "last_7d", label: "Last 7 Days" },
  { preset: "last_14d", label: "Last 14 Days" },
  { preset: "last_30d", label: "Last 30 Days" },
  { preset: "last_90d", label: "Last 90 Days" },
  { preset: "this_month", label: "This Month" },
  { preset: "last_month", label: "Last Month" },
  { preset: "this_year", label: "This Year" },
  { preset: "last_year", label: "Last Year" },
  { preset: "custom", label: "Custom Range" },
];

export interface ResolvedDateWindow {
  preset: DateRangePreset;
  since: string;
  until: string;
  prevSince: string;
  prevUntil: string;
  label: string;
  shortLabel: string;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso?: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function addDays(date: Date, delta: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

export function formatShortDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatFullDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function resolveDateWindow(
  selection: DateRangeSelection,
  now = new Date()
): ResolvedDateWindow {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let start: Date;
  let end: Date;
  let baseLabel: string;

  switch (selection.preset) {
    case "today":
      start = today;
      end = today;
      baseLabel = "Today";
      break;
    case "yesterday":
      start = addDays(today, -1);
      end = start;
      baseLabel = "Yesterday";
      break;
    case "last_7d":
      end = today;
      start = addDays(end, -6);
      baseLabel = "Last 7 Days";
      break;
    case "last_14d":
      end = today;
      start = addDays(end, -13);
      baseLabel = "Last 14 Days";
      break;
    case "last_90d":
      end = today;
      start = addDays(end, -89);
      baseLabel = "Last 90 Days";
      break;
    case "this_month":
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = today;
      baseLabel = "This Month";
      break;
    case "last_month":
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 0);
      baseLabel = "Last Month";
      break;
    case "this_year":
      start = new Date(today.getFullYear(), 0, 1);
      end = today;
      baseLabel = "This Year";
      break;
    case "last_year":
      start = new Date(today.getFullYear() - 1, 0, 1);
      end = new Date(today.getFullYear() - 1, 11, 31);
      baseLabel = "Last Year";
      break;
    case "custom": {
      const parsedStart = parseIsoDate(selection.since);
      const parsedEnd = parseIsoDate(selection.until);
      if (parsedStart && parsedEnd) {
        if (parsedStart <= parsedEnd) {
          start = parsedStart;
          end = parsedEnd;
        } else {
          start = parsedEnd;
          end = parsedStart;
        }
      } else {
        end = today;
        start = addDays(end, -29);
      }
      baseLabel = "Custom";
      break;
    }
    case "last_30d":
    default:
      end = today;
      start = addDays(end, -29);
      baseLabel = "Last 30 Days";
      break;
  }

  const daySpan = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1
  );
  const prevEnd = addDays(start, -1);
  const prevStart = addDays(prevEnd, -(daySpan - 1));

  const since = toIsoDate(start);
  const until = toIsoDate(end);
  const rangeText =
    since === until ? formatShortDate(since) : `${formatShortDate(since)} – ${formatShortDate(until)}`;

  return {
    preset: selection.preset,
    since,
    until,
    prevSince: toIsoDate(prevStart),
    prevUntil: toIsoDate(prevEnd),
    label: `${baseLabel} (${rangeText})`,
    shortLabel: selection.preset === "custom" ? rangeText : baseLabel,
  };
}

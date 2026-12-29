import { cn } from "@/lib/format";

type BadgeVariant =
  | "green"
  | "amber"
  | "red"
  | "blue"
  | "slate"
  | "peach";

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  green:
    "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
  amber:
    "bg-amber-50 text-amber-800 border-amber-200/70 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  red:
    "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60",
  blue:
    "bg-blue-50 text-blue-700 border-blue-200/70 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  slate:
    "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  peach:
    "bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-900/60",
};

const AUTO_STATUS_MAP: Record<string, { variant: BadgeVariant; dot?: string }> = {
  Active: { variant: "green", dot: "bg-emerald-500" },
  Connected: { variant: "green" },
  Healthy: { variant: "green" },
  Firing: { variant: "green" },
  Success: { variant: "green" },
  "Auto-Approved": { variant: "green" },
  Approved: { variant: "green" },
  Qualified: { variant: "green" },
  Converted: { variant: "green" },
  Completed: { variant: "green" },
  Paused: { variant: "amber", dot: "bg-amber-500" },
  "Permission Warning": { variant: "amber" },
  "Alert · High CPL": { variant: "amber" },
  Pending: { variant: "amber" },
  "Due Today": { variant: "amber" },
  Contacted: { variant: "amber" },
  "Auth Expired": { variant: "red" },
  Failed: { variant: "red" },
  Rejected: { variant: "red" },
  Lost: { variant: "red" },
  Critical: { variant: "red" },
  New: { variant: "blue" },
  Scheduled: { variant: "blue" },
  Ready: { variant: "blue" },
  Execute: { variant: "blue" },
  Interested: { variant: "peach" },
  Recommend: { variant: "peach" },
  "AI Estimate": { variant: "peach" },
  Observe: { variant: "slate" },
  System: { variant: "slate" },
  "Awaiting Approval": { variant: "slate" },
  Draft: { variant: "slate" },
  Hidden: { variant: "slate" },
  Invited: { variant: "blue" },
  Info: { variant: "blue" },
  Warning: { variant: "amber" },
  "New Leads": { variant: "green" },
  "Budget Alert": { variant: "amber" },
  "AI Insight": { variant: "peach" },
  Integration: { variant: "red" },
  Workspace: { variant: "blue" },
  Unread: { variant: "blue" },
  "Action Needed": { variant: "red" },
  Read: { variant: "slate" },
  Operational: { variant: "green" },
  Normal: { variant: "blue" },
  "Agency Suite": { variant: "blue" },
  "Pro Tier": { variant: "green" },
  Suspended: { variant: "red" },
  Canceled: { variant: "red" },
  Trialing: { variant: "blue" },
  "Past Due": { variant: "red" },
  Audit: { variant: "slate" },
};

export function StatusBadge({
  label,
  variant,
  showDot = false,
  className,
}: {
  label: string;
  variant?: BadgeVariant;
  showDot?: boolean;
  className?: string;
}) {
  const mapped = AUTO_STATUS_MAP[label];
  const resolvedVariant = variant ?? mapped?.variant ?? "slate";
  const dotColor = showDot ? mapped?.dot : undefined;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
        VARIANT_STYLES[resolvedVariant],
        className
      )}
    >
      {dotColor ? <span className={cn("h-1.5 w-1.5 rounded-full", dotColor)} /> : null}
      {label}
    </span>
  );
}

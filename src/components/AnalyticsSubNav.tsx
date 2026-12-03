import Link from "next/link";

export type AnalyticsTabKey =
  | "overview"
  | "campaigns"
  | "ad-sets"
  | "ads"
  | "audience"
  | "creatives"
  | "leads"
  | "budget";

const TABS: Array<{ key: AnalyticsTabKey; label: string; href: string }> = [
  { key: "overview", label: "Account Overview", href: "/analytics" },
  { key: "campaigns", label: "Campaign Analytics", href: "/analytics/campaigns" },
  { key: "ad-sets", label: "Ad Set Analytics", href: "/analytics/ad-sets" },
  { key: "ads", label: "Ad Analytics", href: "/analytics/ads" },
  { key: "audience", label: "Audience Analytics", href: "/analytics/audience" },
  { key: "creatives", label: "Creative Analytics", href: "/analytics/creatives" },
  { key: "leads", label: "Lead Analytics", href: "/analytics/leads" },
  { key: "budget", label: "Budget Analytics", href: "/analytics/budget" },
];

export function AnalyticsSubNav({ active }: { active: AnalyticsTabKey }) {
  return (
    <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          className={
            active === tab.key
              ? "rounded-lg bg-[#eef4ff] px-3 py-1.5 text-xs font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400"
              : "rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
          }
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}

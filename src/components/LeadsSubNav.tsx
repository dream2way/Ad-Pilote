import Link from "next/link";

export function LeadsSubNav({
  active,
}: {
  active: "overview" | "kanban" | "table" | "assign" | "follow-ups";
}) {
  const tabs = [
    { key: "overview", label: "Overview", href: "/leads" },
    { key: "kanban", label: "Kanban Board", href: "/leads/kanban" },
    { key: "table", label: "Management Table", href: "/leads/table" },
    { key: "assign", label: "Assignment & Routing", href: "/leads/assign" },
    { key: "follow-ups", label: "Follow-Ups", href: "/leads/follow-ups" },
  ] as const;

  return (
    <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
      {tabs.map((tab) => (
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

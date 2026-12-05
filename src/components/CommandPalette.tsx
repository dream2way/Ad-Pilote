"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Megaphone, Search, Shield, Sparkles, UserCheck, Wallet, Workflow, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";

export function CommandPalette() {
  const router = useRouter();
  const { authRequired, user } = useAuth();
  const { commandOpen, setCommandOpen, clients, campaigns, adAccounts, leads, automationRules } =
    useAdPilot();
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all: Array<{
      id: string;
      category: string;
      title: string;
      subtitle: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      { id: "p-overview", category: "Pages", title: "Overview Dashboard", subtitle: "Portfolio metrics & trends", href: "/", icon: Sparkles },
      { id: "p-new-camp", category: "Quick Action", title: "Create Campaign Wizard", subtitle: "5-step Meta campaign builder", href: "/campaigns/new", icon: Megaphone },
      { id: "p-ai", category: "Quick Action", title: "AdPilot AI Assistant", subtitle: "Chat with AI performance analyst", href: "/ai-assistant", icon: Sparkles },
      { id: "p-kanban", category: "Quick Action", title: "Lead Kanban Board", subtitle: "Drag/move leads across stages", href: "/leads/kanban", icon: UserCheck },
      { id: "p-admin", category: "Pages", title: "Platform Admin Dashboard", subtitle: "Super-admin console & platform metrics", href: "/admin", icon: Shield },
      ...clients.map((c) => ({
        id: `c-${c.id}`,
        category: "Clients",
        title: c.name,
        subtitle: `${c.legalName} · ${c.status}`,
        href: `/clients/workspace?id=${c.id}`,
        icon: Briefcase,
      })),
      ...campaigns.map((c) => ({
        id: `cmp-${c.id}`,
        category: "Campaigns",
        title: c.name,
        subtitle: `${c.clientName} · ${c.objective} · ${c.status}`,
        href: `/campaigns/detail?id=${c.id}`,
        icon: Megaphone,
      })),
      ...adAccounts.map((a) => ({
        id: `acc-${a.id}`,
        category: "Ad Accounts",
        title: `${a.name} (${a.id})`,
        subtitle: `${a.clientName} · ${a.permissionStatus}`,
        href: `/ad-accounts/detail?id=${a.id}`,
        icon: Wallet,
      })),
      ...leads.map((l) => ({
        id: `lead-${l.id}`,
        category: "Leads",
        title: l.name,
        subtitle: `${l.clientName} · ${l.status} · ${l.phone}`,
        href: `/leads/detail?id=${l.id}`,
        icon: UserCheck,
      })),
      ...automationRules.map((r) => ({
        id: `rule-${r.id}`,
        category: "Automation",
        title: r.name,
        subtitle: `${r.trigger} · ${r.safetyMode}`,
        href: `/automation/builder?id=${r.id}`,
        icon: Workflow,
      })),
    ];

    if (!q) return all.slice(0, 10);
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, clients, campaigns, adAccounts, leads, automationRules]);

  if (!commandOpen || (authRequired && !user)) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-20 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={() => setCommandOpen(false)} />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search campaigns, clients, ad accounts, leads, or pages..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching records found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setCommandOpen(false);
                        setQuery("");
                        router.push(item.href);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {item.category}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

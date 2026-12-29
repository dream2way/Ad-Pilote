"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ChevronDown,
  Command,
  Cpu,
  CreditCard,
  FileBarChart2,
  FolderOpen,
  History,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Megaphone,
  Moon,
  Network,
  Plug,
  ScrollText,
  Search,
  Server,
  Settings,
  Shield,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Wallet,
  Workflow,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/format";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefixes?: string[];
  badge?: number;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    authRequired,
    user,
    loading: authLoading,
    isPlatformAdmin,
    adminChecked,
    isUserSuspended,
    signOutUser,
  } = useAuth();
  const {
    clients,
    adAccounts,
    selectedAgency,
    setSelectedAgency,
    selectedClientId,
    setSelectedClientId,
    selectedAccountId,
    setSelectedAccountId,
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    setCommandOpen,
    unreadNotificationsCount,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    organizationQuota,
  } = useAdPilot();

  const [notifOpen, setNotifOpen] = React.useState(false);

  const isPublicRoute = pathname === "/login" || pathname === "/privacy-policy";

  React.useEffect(() => {
    if (authRequired && !authLoading && !user && !isPublicRoute) {
      router.replace("/login");
    }
  }, [authRequired, authLoading, user, isPublicRoute, router]);

  const navGroups: NavGroup[] = [
    {
      section: "WORKSPACE",
      items: [
        { label: "Overview", href: "/", icon: LayoutDashboard },
        { label: "Clients", href: "/clients", icon: Briefcase, matchPrefixes: ["/clients"] },
        { label: "Integrations", href: "/integrations", icon: Plug, matchPrefixes: ["/integrations"] },
        { label: "Ad Accounts", href: "/ad-accounts", icon: Wallet, matchPrefixes: ["/ad-accounts"] },
      ],
    },
    {
      section: "ADVERTISING",
      items: [
        { label: "Campaigns", href: "/campaigns", icon: Megaphone, matchPrefixes: ["/campaigns"] },
        { label: "Ad Sets", href: "/ad-sets", icon: Layers, matchPrefixes: ["/ad-sets"] },
        { label: "Ads & Creatives", href: "/ads", icon: ImageIcon, matchPrefixes: ["/ads"] },
        { label: "Analytics", href: "/analytics", icon: BarChart3, matchPrefixes: ["/analytics"] },
        { label: "Reports", href: "/reports", icon: FileBarChart2, matchPrefixes: ["/reports"] },
      ],
    },
    {
      section: "AI & AUTOMATION",
      items: [
        { label: "AI Assistant", href: "/ai-assistant", icon: Sparkles, matchPrefixes: ["/ai-assistant"] },
        { label: "AI Insights", href: "/ai-insights", icon: Lightbulb, matchPrefixes: ["/ai-insights"] },
        {
          label: "Automation Rules",
          href: "/automation",
          icon: Workflow,
          matchPrefixes: ["/automation/new", "/automation/builder", "/automation/overview"],
        },
        {
          label: "Automation History",
          href: "/automation/history",
          icon: History,
          matchPrefixes: ["/automation/history", "/automation/approvals"],
        },
      ],
    },
    {
      section: "BUSINESS MANAGEMENT",
      items: [
        { label: "Leads / CRM", href: "/leads", icon: UserCheck, matchPrefixes: ["/leads"] },
        { label: "Team Members", href: "/team", icon: Users, matchPrefixes: ["/team"] },
        { label: "Media Library", href: "/media-library", icon: FolderOpen, matchPrefixes: ["/media-library"] },
        {
          label: "Notifications",
          href: "/notifications",
          icon: Bell,
          matchPrefixes: ["/notifications"],
          badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
        },
      ],
    },
    {
      section: "ACCOUNT",
      items: [
        { label: "Billing & Plans", href: "/billing", icon: CreditCard, matchPrefixes: ["/billing"] },
        { label: "Settings", href: "/settings", icon: Settings, matchPrefixes: ["/settings"] },
        { label: "Security & Logs", href: "/security", icon: Shield, matchPrefixes: ["/security"] },
      ],
    },
    ...(adminChecked && isPlatformAdmin
      ? [
          {
            section: "PLATFORM ADMIN",
            items: [
              { label: "Admin Dashboard", href: "/admin", icon: Shield },
              { label: "Platform Users", href: "/admin/users", icon: Users, matchPrefixes: ["/admin/users"] },
              { label: "Organizations", href: "/admin/organizations", icon: Building2, matchPrefixes: ["/admin/organizations"] },
              { label: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard, matchPrefixes: ["/admin/subscriptions"] },
              { label: "Meta API Usage", href: "/admin/api-usage", icon: Network, matchPrefixes: ["/admin/api-usage"] },
              { label: "AI Usage", href: "/admin/ai-usage", icon: Cpu, matchPrefixes: ["/admin/ai-usage"] },
              { label: "System Health", href: "/admin/system-health", icon: Server, matchPrefixes: ["/admin/system-health"] },
              { label: "Platform Logs", href: "/admin/logs", icon: ScrollText, matchPrefixes: ["/admin/logs"] },
            ],
          } satisfies NavGroup,
        ]
      : []),
  ];

  const isActive = (item: NavItem) => {
    if (item.href === "/" || item.href === "/admin") return pathname === item.href;
    if (item.href === "/automation") {
      return (
        pathname === "/automation" ||
        pathname.startsWith("/automation/new") ||
        pathname.startsWith("/automation/builder") ||
        pathname.startsWith("/automation/overview")
      );
    }
    if (item.href === "/automation/history") {
      return (
        pathname.startsWith("/automation/history") ||
        pathname.startsWith("/automation/approvals")
      );
    }
    if (pathname === item.href) return true;
    return item.matchPrefixes?.some((p) => pathname.startsWith(p)) ?? false;
  };

  const breadcrumbs = React.useMemo(() => {
    const map: Array<[string, string[]]> = [
      ["/", ["Overview"]],
      ["/clients/new", ["Workspace", "Add New Client"]],
      ["/clients", ["Workspace", "Clients Overview"]],
      ["/integrations/connect", ["Workspace", "Connect Meta Account"]],
      ["/integrations/settings", ["Account", "Integration Settings"]],
      ["/integrations", ["Workspace", "Integrations Overview"]],
      ["/ad-accounts", ["Workspace", "Connected Meta Accounts"]],
      ["/campaigns/new", ["Advertising", "Create Campaign"]],
      ["/campaigns", ["Advertising", "Campaign Management"]],
      ["/ad-sets", ["Advertising", "Ad Set Management"]],
      ["/ads/new", ["Advertising", "Create Advertisement"]],
      ["/ads/preview", ["Advertising", "Advertisement Preview"]],
      ["/ads/library", ["Advertising", "Creative Library"]],
      ["/ads", ["Advertising", "Ads Management"]],
      ["/analytics/campaigns", ["Analytics & Reporting", "Campaign Analytics"]],
      ["/analytics/ad-sets", ["Analytics & Reporting", "Ad Set Analytics"]],
      ["/analytics/ads", ["Analytics & Reporting", "Ad Analytics"]],
      ["/analytics/audience", ["Analytics & Reporting", "Audience Analytics"]],
      ["/analytics/creatives", ["Analytics & Reporting", "Creative Analytics"]],
      ["/analytics/leads", ["Analytics & Reporting", "Lead Analytics"]],
      ["/analytics/budget", ["Analytics & Reporting", "Budget Analytics"]],
      ["/analytics", ["Analytics & Reporting", "Analytics Overview"]],
      ["/reports/new", ["Analytics & Reporting", "Create Report"]],
      ["/reports/preview", ["Analytics & Reporting", "Report Preview"]],
      ["/reports/scheduled", ["Analytics & Reporting", "Scheduled Reports"]],
      ["/reports", ["Analytics & Reporting", "Reports Overview"]],
      ["/ai-assistant", ["AI & Automation", "AdPilot AI Assistant"]],
      ["/ai-insights/recommendations", ["AI & Automation", "AI Recommendations"]],
      ["/ai-insights/analysis", ["AI & Automation", "AI Campaign Analysis"]],
      ["/ai-insights/budget-planner", ["AI & Automation", "AI Budget Planner"]],
      ["/ai-insights", ["AI & Automation", "AI Insights"]],
      ["/automation/overview", ["AI & Automation", "Automation Overview"]],
      ["/automation/new", ["AI & Automation", "Create Automation Workflow"]],
      ["/automation/builder", ["AI & Automation", "Workflow Builder"]],
      ["/automation/approvals", ["AI & Automation", "Pending Automation Approvals"]],
      ["/automation/history", ["AI & Automation", "Automation Execution History"]],
      ["/automation", ["AI & Automation", "Automation Rules"]],
      ["/leads/kanban", ["Business Management", "Lead Kanban Board"]],
      ["/leads/table", ["Business Management", "Lead Management Table"]],
      ["/leads/assign", ["Business Management", "Lead Assignment"]],
      ["/leads/follow-ups", ["Business Management", "Lead Follow-up Management"]],
      ["/leads/new", ["Business Management", "Add New Lead"]],
      ["/leads", ["Business Management", "Leads Overview"]],
      ["/team/invite", ["Business Management", "Invite Team Member"]],
      ["/team/roles", ["Business Management", "Role & Permission Management"]],
      ["/team", ["Business Management", "Team Members"]],
      ["/media-library", ["Business Management", "Media Library"]],
      ["/notifications", ["Business Management", "Notifications Center"]],
      ["/billing/plans", ["Account", "Subscription Plans"]],
      ["/billing/history", ["Account", "Payment History"]],
      ["/billing", ["Account", "Billing & Plans"]],
      ["/settings/profile", ["Account", "User Profile"]],
      ["/settings/integrations", ["Account", "Integration Settings"]],
      ["/settings/notifications", ["Account", "Notification Settings"]],
      ["/settings", ["Account", "Workspace Settings"]],
      ["/security/logs", ["Account", "Activity Logs"]],
      ["/security", ["Account", "Security Settings"]],
      ["/admin/logs", ["Platform Admin", "Platform Activity Logs"]],
      ["/admin/system-health", ["Platform Admin", "System Health Monitoring"]],
      ["/admin/ai-usage", ["Platform Admin", "AI Usage Monitoring"]],
      ["/admin/api-usage", ["Platform Admin", "API Usage Monitoring"]],
      ["/admin/subscriptions", ["Platform Admin", "Subscription Management"]],
      ["/admin/users", ["Platform Admin", "User Management"]],
      ["/admin/organizations", ["Platform Admin", "Organization Management"]],
      ["/admin", ["Platform Admin", "Admin Dashboard"]],
    ];

    if (pathname.startsWith("/clients/workspace")) {
      return ["Workspace", "Client Workspace Dashboard"];
    }
    if (pathname.startsWith("/clients/detail")) {
      return ["Workspace", "Client Profile"];
    }
    if (pathname.startsWith("/clients/") && pathname.endsWith("/workspace")) {
      return ["Workspace", "Client Workspace Dashboard"];
    }
    if (pathname.startsWith("/clients/") && pathname !== "/clients/new") {
      return ["Workspace", "Client Profile"];
    }
    if (pathname.startsWith("/ad-accounts/detail") || pathname.startsWith("/ad-accounts/")) {
      return ["Workspace", "Ad Account Details"];
    }
    if (pathname.startsWith("/campaigns/edit") || (pathname.startsWith("/campaigns/") && pathname.endsWith("/edit"))) {
      return ["Advertising", "Edit Campaign"];
    }
    if (pathname.startsWith("/campaigns/detail") || (pathname.startsWith("/campaigns/") && pathname !== "/campaigns/new")) {
      return ["Advertising", "Campaign Details"];
    }
    if (pathname.startsWith("/ad-sets/detail") || pathname.startsWith("/ad-sets/")) {
      return ["Advertising", "Ad Set Details"];
    }
    if (
      pathname.startsWith("/ads/detail") ||
      (pathname.startsWith("/ads/") &&
        !["/ads/new", "/ads/preview", "/ads/library"].includes(pathname))
    ) {
      return ["Advertising", "Ad Details"];
    }
    if (
      pathname.startsWith("/leads/detail") ||
      (pathname.startsWith("/leads/") &&
        !["/leads/kanban", "/leads/table", "/leads/assign", "/leads/follow-ups", "/leads/new"].includes(pathname))
    ) {
      return ["Business Management", "Lead Details"];
    }
    if (
      pathname.startsWith("/team/detail") ||
      (pathname.startsWith("/team/") && !["/team/invite", "/team/roles"].includes(pathname))
    ) {
      return ["Business Management", "Team Member Details"];
    }
    if (pathname.startsWith("/media-library/detail") || pathname.startsWith("/media-library/")) {
      return ["Business Management", "Media Asset Details"];
    }

    for (const [prefix, crumbs] of map) {
      if (prefix === "/" && pathname === "/") return crumbs;
      if (prefix !== "/" && pathname.startsWith(prefix)) return crumbs;
    }
    return ["Overview"];
  }, [pathname]);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileMenuOpen(false)}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1456db] text-sm font-bold text-white shadow-sm">
            A
          </div>
          {!sidebarCollapsed ? (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13.5px] font-bold tracking-tight text-slate-900 dark:text-white">
                AdPilot(e)
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {selectedAgency}
              </div>
            </div>
          ) : null}
        </Link>
        <button
          type="button"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.section}>
            {!sidebarCollapsed ? (
              <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                {group.section}
              </div>
            ) : null}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={cn(
                        "group flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition",
                        active
                          ? "bg-[#eef4ff] text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active
                              ? "text-[#1456db] dark:text-blue-400"
                              : item.label === "AI Assistant"
                                ? "text-amber-500"
                                : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                          )}
                        />
                        {!sidebarCollapsed ? <span className="truncate">{item.label}</span> : null}
                      </span>
                      {!sidebarCollapsed && item.badge ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold text-white">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (authRequired && (authLoading || !user)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 text-center dark:bg-[#090d16]">
        <div className="flex h-10 w-10 animate-pulse items-center justify-center rounded-xl bg-[#1456db] text-sm font-bold text-white">
          AP
        </div>
        <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
          {authLoading ? "Verifying session..." : "Redirecting to sign in..."}
        </p>
      </div>
    );
  }

  const isAdminRoute = pathname.startsWith("/admin");
  const displayName = user?.displayName?.trim() || user?.email || selectedAgency;
  const displayInitials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "AP";

  return (
    <div className="flex min-h-screen bg-[#f8fafc] text-slate-900 dark:bg-[#090d16] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-slate-200/90 bg-white transition-all duration-200 lg:block dark:border-slate-800 dark:bg-slate-900",
          sidebarCollapsed ? "w-[68px]" : "w-[228px]"
        )}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[250px] border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {SidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:px-6">
          {/* Left: Sidebar Toggle + Breadcrumbs */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileMenuOpen(true);
                } else {
                  setSidebarCollapsed(!sidebarCollapsed);
                }
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-slate-500 dark:text-slate-400">
              <span className="hidden truncate sm:inline">{selectedAgency}</span>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb}>
                  <span className="hidden text-slate-300 sm:inline dark:text-slate-600">&gt;</span>
                  <span
                    className={cn(
                      "truncate",
                      idx === breadcrumbs.length - 1
                        ? "font-semibold text-slate-900 dark:text-white"
                        : "hidden md:inline"
                    )}
                  >
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Agency Badge / Selector */}
            <div className="relative hidden xl:block">
              <select
                value={selectedAgency}
                onChange={(e) => setSelectedAgency(e.target.value)}
                aria-label="Select Agency"
                className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value={selectedAgency}>Workspace: {selectedAgency}</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 text-slate-400" />
            </div>

            {/* Client Selector */}
            <div className="relative hidden md:block">
              <select
                value={selectedClientId}
                onChange={(e) => {
                  setSelectedClientId(e.target.value);
                  setSelectedAccountId("all");
                }}
                aria-label="Select Client"
                className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="all">
                  All Clients ({clients.filter((c) => !c.hidden).length})
                </option>
                {clients
                  .filter((c) => !c.hidden)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 text-slate-400" />
            </div>

            {/* Meta Ad Account Selector */}
            <div className="relative hidden lg:block">
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                aria-label="Select Meta Ad Account"
                className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="all">
                  All Meta Accounts (
                  {
                    adAccounts.filter(
                      (a) =>
                        !a.hidden &&
                        (selectedClientId === "all" || a.clientId === selectedClientId)
                    ).length
                  }
                  )
                </option>
                {adAccounts
                  .filter(
                    (a) =>
                      !a.hidden &&
                      (selectedClientId === "all" || a.clientId === selectedClientId)
                  )
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.id})
                    </option>
                  ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 text-slate-400" />
            </div>

            {/* Global Search / Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs text-slate-400 transition hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search campaigns, clients...</span>
              <kbd className="hidden items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:inline-flex dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            {/* AdPilot AI Quick Button */}
            <Link
              href="/ai-assistant"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300/90 bg-amber-50/70 px-2.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100/70 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>AdPilot AI</span>
            </Link>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationsCount > 0 ? (
                  <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadNotificationsCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Notifications ({unreadNotificationsCount} unread)
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-[#1456db] hover:underline dark:text-blue-400"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="py-4 text-center text-xs text-slate-400">
                          No notifications yet.
                        </div>
                      ) : null}
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            router.push(n.href);
                          }}
                          className={cn(
                            "flex w-full items-start gap-2.5 rounded-lg p-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800",
                            !n.read && "bg-blue-50/50 dark:bg-blue-950/30"
                          )}
                        >
                          <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1456db]" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                              {n.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {n.timeAgo} · {n.category}
                            </p>
                          </div>
                          {!n.read ? (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1456db]" />
                          ) : null}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 border-t border-slate-100 pt-2 text-center dark:border-slate-800">
                      <Link
                        href="/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-medium text-[#1456db] hover:underline dark:text-blue-400"
                      >
                        View all notifications
                      </Link>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* User Profile */}
            <Link
              href="/settings/profile"
              className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition hover:bg-slate-100/80 dark:hover:bg-slate-800"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1456db] text-xs font-bold text-white">
                {displayInitials}
              </div>
              <div className="hidden leading-tight sm:block">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {displayName}
                </div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  {user?.email ?? "Workspace Owner"}
                </div>
              </div>
            </Link>

            {user ? (
              <button
                type="button"
                onClick={() => {
                  void signOutUser().then(() => router.replace("/login"));
                }}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          {isAdminRoute && authRequired && !adminChecked ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Checking platform administrator access...
            </div>
          ) : isAdminRoute && authRequired && adminChecked && !isPlatformAdmin ? (
            <div className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs dark:border-rose-900/60 dark:bg-slate-900">
              <Shield className="mx-auto h-8 w-8 text-rose-500" />
              <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Platform Admin Access Restricted
              </h1>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Signed in as <strong>{user?.email}</strong>. Platform administrator routes require
                authorization in <code>platformAdmins/{user?.uid}</code> in Cloud Firestore.
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
              >
                Return to Workspace
              </Link>
            </div>
          ) : isUserSuspended ? (
            <div className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs dark:border-rose-900/60 dark:bg-slate-900">
              <Shield className="mx-auto h-8 w-8 text-rose-500" />
              <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Account Suspended
              </h1>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Your user account (<strong>{user?.email}</strong>) has been suspended by a platform
                administrator.
              </p>
              <button
                type="button"
                onClick={() => {
                  void signOutUser().then(() => router.replace("/login"));
                }}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
              >
                Sign Out
              </button>
            </div>
          ) : !isAdminRoute && organizationQuota?.status === "Suspended" ? (
            <div className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs dark:border-rose-900/60 dark:bg-slate-900">
              <Shield className="mx-auto h-8 w-8 text-rose-500" />
              <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Organization Workspace Suspended
              </h1>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Access to <strong>{organizationQuota.name || selectedAgency}</strong> has been temporarily
                suspended by a platform administrator. Please contact support or billing to reactivate your account.
              </p>
              {isPlatformAdmin ? (
                <Link
                  href="/admin/organizations"
                  className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
                >
                  Open Organization Management
                </Link>
              ) : null}
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

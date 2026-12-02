"use client";

import React from "react";
import Link from "next/link";
import { Activity, Bell, CheckCheck } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";

export default function NotificationsPage() {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAdPilot();

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time agency alerts for Meta leads, automation approvals, and sync health.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>Mark All Read ({unreadNotificationsCount})</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex flex-wrap items-center justify-between gap-4 px-5 py-4",
                !n.read && "bg-blue-50/35 dark:bg-blue-950/20"
              )}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
                  {n.read ? <Activity className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {n.title}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {n.description}
                  </p>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {n.timeAgo} · {n.category}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {!n.read ? (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  >
                    Mark read
                  </button>
                ) : null}
                <Link
                  href={n.href}
                  onClick={() => markNotificationRead(n.id)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1456db] transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
                >
                  Inspect
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

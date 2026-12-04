"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCheck, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { AppNotification } from "@/lib/types";

const PAGE_SIZE = 10;

export default function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAdPilot();
  const [categoryFilter, setCategoryFilter] = useState<AppNotification["category"] | null>(null);
  const [page, setPage] = useState(1);

  const filteredNotifications = useMemo(() => {
    if (!categoryFilter) return notifications;
    return notifications.filter((n) => n.category === categoryFilter);
  }, [notifications, categoryFilter]);

  const paginatedNotifications = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredNotifications.slice(start, start + PAGE_SIZE);
  }, [filteredNotifications, page]);

  const toggleCategory = (category: AppNotification["category"]) => {
    setPage(1);
    setCategoryFilter((prev) => (prev === category ? null : category));
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notifications Center
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Alerts for new leads, budget thresholds, AI recommendations, and Meta connection health.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>Mark All as Read</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              All Notifications (Sample)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Filter by category or clear read alerts.
            </p>
          </div>

          {categoryFilter ? (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter(null);
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>Category: {categoryFilter}</span>
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Category</th>
                <th className="px-3 py-3">Message</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Time</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedNotifications.map((n) => {
                const statusText = n.read ? "Read" : (n.statusLabel ?? "Unread");
                return (
                  <tr
                    key={n.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleCategory(n.category)}
                        title={`Filter by ${n.category}`}
                        className="cursor-pointer transition hover:opacity-85"
                      >
                        <StatusBadge label={n.category} />
                      </button>
                    </td>
                    <td className="px-3 py-3.5 text-slate-800 dark:text-slate-200">
                      <Link
                        href={n.href}
                        onClick={() => markNotificationRead(n.id)}
                        className="hover:text-[#1456db] hover:underline dark:hover:text-blue-400"
                      >
                        {n.title}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                      {n.client ?? "Portfolio"}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-500 dark:text-slate-400">
                      {n.timeAgo}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        disabled={n.read}
                        className="cursor-pointer disabled:cursor-default"
                        title={n.read ? "Read" : "Click to mark as read"}
                      >
                        <StatusBadge label={statusText} />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {paginatedNotifications.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No notifications match the selected category.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredNotifications.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

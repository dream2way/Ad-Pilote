"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Check } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";

interface NotificationPrefRow {
  id: string;
  label: string;
  email: boolean;
  inApp: boolean;
}

const INITIAL_PREFS: NotificationPrefRow[] = [
  { id: "new-leads", label: "New Meta Leads Received", email: true, inApp: true },
  { id: "cpl-threshold", label: "CPL Exceeds Threshold Alert", email: true, inApp: true },
  { id: "pending-approval", label: "Pending Automation Approval", email: true, inApp: true },
  { id: "oauth-expiry", label: "Meta OAuth Token Expiry Warning", email: true, inApp: true },
];

function CircleToggle({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={checked}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition",
          checked
            ? "bg-[#1456db] text-white"
            : "border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
        )}
      >
        {checked ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
      </span>
      <span>{label}</span>
    </button>
  );
}

export default function NotificationSettingsPage() {
  const { showToast } = useAdPilot();
  const [prefs, setPrefs] = useState<NotificationPrefRow[]>(INITIAL_PREFS);

  const toggleChannel = (id: string, channel: "email" | "inApp") => {
    setPrefs((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [channel]: !row[channel] } : row))
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    showToast("Notification preferences saved", "Alert delivery channels updated.");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notification Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose email and in-app alert preferences for leads, budget caps, and automation.
          </p>
        </div>

        <Link
          href="/notifications"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Bell className="h-3.5 w-3.5" />
          <span>Notifications Center</span>
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-3xl space-y-3 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        {prefs.map((row) => (
          <div
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/50"
          >
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {row.label}
            </span>

            <div className="flex items-center gap-4">
              <CircleToggle
                checked={row.email}
                label="Email"
                onClick={() => toggleChannel(row.id, "email")}
              />
              <CircleToggle
                checked={row.inApp}
                label="In-App"
                onClick={() => toggleChannel(row.id, "inApp")}
              />
            </div>
          </div>
        ))}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}

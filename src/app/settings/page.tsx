"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Network } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";

export default function WorkspaceSettingsPage() {
  const {
    selectedAgency,
    setSelectedAgency,
    workspacePreferences,
    updateWorkspacePreferences,
    showToast,
  } = useAdPilot();

  const [organizationNameDraft, setOrganizationName] = useState<string | null>(null);
  const [currencyDraft, setCurrency] = useState<string | null>(null);
  const [timezoneDraft, setTimezone] = useState<string | null>(null);
  const [safetyModeDraft, setSafetyMode] = useState<string | null>(null);

  const organizationName = organizationNameDraft ?? selectedAgency;
  const currency = currencyDraft ?? workspacePreferences?.currency ?? "INR (₹) — Indian Rupee";
  const timezone = timezoneDraft ?? workspacePreferences?.timezone ?? "Asia/Kolkata (IST +05:30)";
  const safetyMode =
    safetyModeDraft ?? workspacePreferences?.defaultSafetyMode ?? "Recommend (Approval Required)";

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextAgency = organizationName.trim() || selectedAgency;
    setSelectedAgency(nextAgency);
    updateWorkspacePreferences({ currency, timezone, defaultSafetyMode: safetyMode });
    setOrganizationName(null);
    setCurrency(null);
    setTimezone(null);
    setSafetyMode(null);
    showToast(
      "Workspace settings saved",
      `${nextAgency} · ${currency.split(" ")[0]} · ${safetyMode}`
    );
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Workspace Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure organization name, branding, default currency (INR), and timezone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/settings/integrations"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Network className="h-3.5 w-3.5" />
            <span>Integration Settings</span>
          </Link>
          <Link
            href="/settings/notifications"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Notification Settings</span>
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-3xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Organization Name
            </label>
            <input
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Default Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>INR (₹) — Indian Rupee</option>
              <option>USD ($) — US Dollar</option>
              <option>EUR (€) — Euro</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Timezone
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>Asia/Kolkata (IST +05:30)</option>
              <option>UTC (+00:00)</option>
              <option>America/New_York (EST)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Default Automation Safety Mode
            </label>
            <select
              value={safetyMode}
              onChange={(e) => setSafetyMode(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>Recommend (Approval Required)</option>
              <option>Observe (Read-Only)</option>
              <option>Execute (Auto-Apply)</option>
            </select>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Save Workspace Settings
          </button>
        </div>
      </form>
    </div>
  );
}

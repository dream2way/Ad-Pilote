"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Network, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";

export default function IntegrationSettingsPage() {
  const {
    integrationSettings,
    updateIntegrationSettings,
    clearMetaConnection,
    syncAllAccounts,
    syncingInsights,
  } = useAdPilot();
  const [autoSyncDraft, setAutoSync] = useState<boolean | null>(null);
  const [syncIntervalDraft, setSyncIntervalMinutes] = useState<1 | 5 | 15 | 30 | null>(null);
  const [instantWebhookDraft, setInstantWebhook] = useState<boolean | null>(null);
  const [metaAppIdDraft, setMetaAppId] = useState<string | null>(null);

  const autoSync = autoSyncDraft ?? integrationSettings.autoSyncInsights;
  const syncIntervalMinutes = syncIntervalDraft ?? integrationSettings.syncIntervalMinutes ?? 1;
  const instantWebhook = instantWebhookDraft ?? integrationSettings.instantLeadWebhook;
  const metaAppId = metaAppIdDraft ?? integrationSettings.metaAppId ?? "";

  const savedToken = integrationSettings.metaAccessToken?.trim() ?? "";
  const isPermanent =
    integrationSettings.metaTokenType === "system_user" ||
    integrationSettings.metaTokenExpiresAt === 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateIntegrationSettings({
      autoSyncInsights: autoSync,
      syncIntervalMinutes,
      instantLeadWebhook: instantWebhook,
      metaAppId: metaAppId.trim(),
    });
    setAutoSync(null);
    setSyncIntervalMinutes(null);
    setInstantWebhook(null);
    setMetaAppId(null);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Integration Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure Meta Marketing API sync intervals, webhook endpoints, and token refresh
            alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingInsights}
            onClick={() => syncAllAccounts()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", syncingInsights && "animate-spin")} />
            <span>{syncingInsights ? "Syncing Meta..." : "Sync Everything Now"}</span>
          </button>
          <Link
            href="/ad-accounts"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Network className="h-3.5 w-3.5" />
            <span>Connected Accounts</span>
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-3xl space-y-3 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={() => setAutoSync((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 text-left transition hover:border-blue-200 dark:border-slate-800 dark:bg-slate-950/50"
        >
          <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Auto-Sync Everything from Meta
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Refresh campaigns, ad sets, ads, funds, leads &amp; deletions every{" "}
                {syncIntervalMinutes === 1 ? "1 minute" : `${syncIntervalMinutes} minutes`}
              </div>
            </div>
            <span
              className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition",
                autoSync
                  ? "bg-[#1456db] text-white"
                  : "border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
              )}
            >
              {autoSync ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
            </span>
          </button>

          {autoSync ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <label
                htmlFor="settings-sync-interval"
                className="mb-1 block text-xs font-semibold text-slate-900 dark:text-white"
              >
                Auto-Sync Interval
              </label>
              <select
                id="settings-sync-interval"
                value={syncIntervalMinutes}
                onChange={(e) => {
                  const next = Number(e.target.value) as 1 | 5 | 15 | 30;
                  setSyncIntervalMinutes(next);
                  updateIntegrationSettings({ syncIntervalMinutes: next });
                }}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value={1}>Every 1 minute (Live)</option>
                <option value={5}>Every 5 minutes</option>
                <option value={15}>Every 15 minutes</option>
                <option value={30}>Every 30 minutes</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Syncs campaigns, ad sets, ads, account balance, media &amp; leads automatically while AdPilot is open, removing deleted Meta campaigns.
              </p>
            </div>
          ) : null}

        <button
          type="button"
          onClick={() => setInstantWebhook((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 text-left transition hover:border-blue-200 dark:border-slate-800 dark:bg-slate-950/50"
        >
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Instant Lead Form Webhook
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Push new leads to CRM immediately
            </div>
          </div>
          <span
            className={cn(
              "flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition",
              instantWebhook
                ? "bg-[#1456db] text-white"
                : "border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
            )}
          >
            {instantWebhook ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
          </span>
        </button>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <label
            htmlFor="settings-meta-app-id"
            className="mb-1 block text-xs font-semibold text-slate-900 dark:text-white"
          >
            Meta App ID (Facebook Login Popup)
          </label>
          <input
            id="settings-meta-app-id"
            value={metaAppId}
            onChange={(e) => setMetaAppId(e.target.value)}
            placeholder="e.g., 1234567890123456"
            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Used by Connect Meta Account to launch the Facebook Login popup.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className={cn(
                  "mt-0.5 h-4 w-4 shrink-0",
                  savedToken ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                )}
              />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Persistent Meta Access Token
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {savedToken
                    ? isPermanent
                      ? "Connected with a Permanent (Never-Expiring) System User Token."
                      : integrationSettings.metaTokenExpiresAt &&
                          integrationSettings.metaTokenExpiresAt > 0
                        ? `Connected (expires ${new Date(
                            integrationSettings.metaTokenExpiresAt * 1000
                          ).toLocaleString()}).`
                        : "Saved in your private workspace for automatic daily syncing."
                    : "No Meta access token saved yet. Connect once with a System User Token to avoid reconnecting daily."}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/integrations/connect"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {savedToken ? "Update Token" : "Connect Meta"}
              </Link>
              {savedToken ? (
                <button
                  type="button"
                  onClick={clearMetaConnection}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Save Integration Settings
          </button>
        </div>
      </form>
    </div>
  );
}

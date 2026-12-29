"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Check, Copy, Loader2, MessageSquare, Send } from "lucide-react";
import {
  useAdPilot,
  type NotificationPreferenceItem,
  type WhatsAppAlertSettings,
} from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";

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

const DEFAULT_WHATSAPP_SETTINGS: WhatsAppAlertSettings = {
  enabled: false,
  provider: "meta_cloud",
  phoneNumberId: "",
  accessToken: "",
  templateName: "",
  templateLanguage: "en",
  webhookUrl: "",
  recipientPhone: "",
  notifyEveryNLeads: 1,
  includeLeadDetails: true,
};

export default function NotificationSettingsPage() {
  const { user } = useAuth();
  const {
    notificationPrefs,
    updateNotificationPrefs,
    integrationSettings,
    updateIntegrationSettings,
    clients,
    campaigns,
    leads,
    showToast,
  } = useAdPilot();
  const [prefsDraft, setPrefsDraft] = useState<NotificationPreferenceItem[] | null>(null);
  const prefs = prefsDraft ?? notificationPrefs ?? [];

  const savedWa = integrationSettings.whatsappAlerts ?? DEFAULT_WHATSAPP_SETTINGS;
  const [waDraft, setWaDraft] = useState<WhatsAppAlertSettings | null>(null);
  const wa: WhatsAppAlertSettings = {
    ...DEFAULT_WHATSAPP_SETTINGS,
    ...savedWa,
    ...(waDraft ?? {}),
    recipientPhone:
      (waDraft?.recipientPhone ?? savedWa.recipientPhone) ||
      clients.find((c) => !c.hidden)?.phone ||
      "",
  };

  const [testingWa, setTestingWa] = useState(false);

  const primaryClient = clients.find((c) => !c.hidden);
  const sampleLead = leads[0];
  const sampleCampaign = campaigns[0];
  const sampleTotalLeads =
    leads.filter((l) => !primaryClient || l.clientId === primaryClient.id).length || 70;

  const webhookCallbackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/meta-webhook${user?.uid ? `?uid=${encodeURIComponent(user.uid)}` : ""}`
      : "/api/meta-webhook";

  const toggleChannel = (id: string, channel: "email" | "inApp") => {
    setPrefsDraft((prev) =>
      (prev ?? notificationPrefs ?? []).map((row) =>
        row.id === id ? { ...row, [channel]: !row[channel] } : row
      )
    );
  };

  const updateWa = (patch: Partial<WhatsAppAlertSettings>) => {
    setWaDraft((prev) => ({
      ...DEFAULT_WHATSAPP_SETTINGS,
      ...savedWa,
      ...(prev ?? {}),
      ...patch,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateNotificationPrefs(prefs);
    setPrefsDraft(null);
    showToast("Notification preferences saved", "Alert delivery channels updated.");
  };

  const handleSaveWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    updateIntegrationSettings({
      whatsappAlerts: {
        ...wa,
        notifyEveryNLeads: Math.max(1, Number(wa.notifyEveryNLeads ?? 1) || 1),
      },
    });
    setWaDraft(null);
  };

  const handleSendTestWhatsApp = async () => {
    if (!wa.recipientPhone?.trim()) {
      showToast("Enter Client WhatsApp Number", "Add a recipient phone number first.", "warning");
      return;
    }
    setTestingWa(true);
    try {
      // Save latest settings so webhook & function share the config
      updateIntegrationSettings({ whatsappAlerts: wa });
      const token = user ? await user.getIdToken() : "";
      const resp = await fetch("/api/send-whatsapp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          recipientPhone: wa.recipientPhone,
          clientName: primaryClient?.name || "Client",
          totalLeads: sampleTotalLeads,
          leadName: sampleLead?.name || "Ramesh Kumar",
          leadPhone: sampleLead?.phone || "+91 98765 43210",
          leadEmail: sampleLead?.email || "",
          campaignName: sampleCampaign?.name || "O2 Fitness Massage Chair Leads",
          configOverride: wa,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        sent?: boolean;
        provider?: string;
        reason?: string;
        error?: string;
      };
      if (resp.ok && json.sent) {
        showToast(
          "Test WhatsApp Alert Sent!",
          `Delivered to ${wa.recipientPhone} via ${json.provider}.`
        );
      } else {
        showToast(
          "WhatsApp Test Not Delivered",
          json.reason || json.error || `Server returned ${resp.status}`,
          "warning"
        );
      }
    } catch (err) {
      showToast(
        "WhatsApp Test Failed",
        err instanceof Error ? err.message : "Could not reach /api/send-whatsapp.",
        "warning"
      );
    } finally {
      setTestingWa(false);
    }
  };

  const previewText = [
    `Hi ${primaryClient?.name || "Karthi"},`,
    `Your ${sampleCampaign?.name || "O2 Fitness Massage Chair"} campaign has received ${sampleTotalLeads} leads so far.`,
    ...(wa.includeLeadDetails !== false
      ? [
          `Latest Lead (#${sampleTotalLeads}):`,
          `Name: ${sampleLead?.name || "Ramesh Kumar"}`,
          `Phone: ${sampleLead?.phone || "+91 98765 43210"}`,
        ]
      : []),
  ].join("\n");

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notification Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose email, in-app, and automatic 24/7 WhatsApp client lead alert settings.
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

      {/* 24/7 Client WhatsApp Lead Alerts (Trigger Path A) */}
      <form
        onSubmit={handleSaveWhatsApp}
        autoComplete="off"
        className="max-w-3xl space-y-4 rounded-xl border border-emerald-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-emerald-900/50 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Automatic Client WhatsApp Lead Alerts (24/7 Meta Webhook)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                When Meta Instant Lead Forms submit, AdPilot fetches the lead&apos;s name &amp;
                phone and notifies the client on WhatsApp with the total lead count.
              </p>
            </div>
          </div>

          <CircleToggle
            checked={wa.enabled}
            label={wa.enabled ? "Enabled" : "Disabled"}
            onClick={() => updateWa({ enabled: !wa.enabled })}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="wa-recipient-phone"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Client WhatsApp Number (with country code)
            </label>
            <input
              id="wa-recipient-phone"
              name="wa_recipient_phone"
              type="tel"
              autoComplete="off"
              value={wa.recipientPhone ?? ""}
              onChange={(e) => updateWa({ recipientPhone: e.target.value })}
              placeholder="e.g., 919876543210"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              10-digit Indian numbers auto-prefix 91; overrides client profile phone if set.
            </p>
          </div>

          <div>
            <label
              htmlFor="wa-notify-every"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notify Every N Leads
            </label>
            <div className="flex gap-2">
              <select
                id="wa-notify-every"
                value={
                  [1, 5, 10, 25, 50, 70].includes(Number(wa.notifyEveryNLeads ?? 1))
                    ? String(wa.notifyEveryNLeads ?? 1)
                    : "custom"
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== "custom") {
                    updateWa({ notifyEveryNLeads: Number(val) });
                  }
                }}
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="1">Every Lead (Count + Name + Phone)</option>
                <option value="5">Every 5 Leads</option>
                <option value="10">Every 10 Leads</option>
                <option value="25">Every 25 Leads</option>
                <option value="50">Every 50 Leads</option>
                <option value="70">Every 70 Leads</option>
                <option value="custom">Custom Interval</option>
              </select>
              <input
                type="number"
                min={1}
                aria-label="Custom lead interval"
                value={wa.notifyEveryNLeads ?? 1}
                onChange={(e) => updateWa({ notifyEveryNLeads: Math.max(1, Number(e.target.value) || 1) })}
                className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
          <CircleToggle
            checked={wa.includeLeadDetails !== false}
            label="Include latest lead's Name & Contact Number in WhatsApp alert"
            onClick={() => updateWa({ includeLeadDetails: wa.includeLeadDetails === false })}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="wa-provider"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              WhatsApp Delivery Method
            </label>
            <select
              id="wa-provider"
              value={wa.provider}
              onChange={(e) =>
                updateWa({ provider: e.target.value as "meta_cloud" | "webhook" })
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="meta_cloud">Meta WhatsApp Business Cloud API</option>
              <option value="webhook">WhatsApp Provider Webhook (AiSensy / Interakt / WATI / Make)</option>
            </select>
          </div>

          {wa.provider === "meta_cloud" ? (
            <div>
              <label
                htmlFor="wa-phone-number-id"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                WhatsApp Phone Number ID
              </label>
              <input
                id="wa-phone-number-id"
                name="wa_cloud_phone_number_id"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                data-lpignore="true"
                value={wa.phoneNumberId ?? ""}
                onChange={(e) => updateWa({ phoneNumberId: e.target.value })}
                placeholder="Numeric ID from Meta WhatsApp Manager → API Setup"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="wa-webhook-url"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Provider Webhook Endpoint URL
              </label>
              <input
                id="wa-webhook-url"
                type="url"
                value={wa.webhookUrl ?? ""}
                onChange={(e) => updateWa({ webhookUrl: e.target.value })}
                placeholder="https://backend.aisensy.com/campaign/t1/api/v2"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}
        </div>

        {wa.provider === "meta_cloud" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label
                htmlFor="wa-access-token"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                WhatsApp API Token
              </label>
              <input
                id="wa-access-token"
                name="wa_cloud_api_token"
                type="text"
                autoComplete="off"
                data-lpignore="true"
                style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                value={wa.accessToken ?? ""}
                onChange={(e) => updateWa({ accessToken: e.target.value })}
                placeholder="Optional if System User token has WhatsApp"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="wa-template-name"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Approved Template Name
              </label>
              <input
                id="wa-template-name"
                value={wa.templateName ?? ""}
                onChange={(e) => updateWa({ templateName: e.target.value })}
                placeholder="e.g., lead_alert (blank = text)"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="wa-template-lang"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Template Language
              </label>
              <input
                id="wa-template-lang"
                value={wa.templateLanguage ?? "en"}
                onChange={(e) => updateWa({ templateLanguage: e.target.value })}
                placeholder="en"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>
        ) : null}

        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-[11px] dark:border-slate-800 dark:bg-slate-950/50">
          <div className="font-semibold text-slate-700 dark:text-slate-300">
            Meta Lead Ads Webhook Callback URL (Subscribe <code>leadgen</code> field in Meta Developers)
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded bg-white px-2.5 py-1.5 text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-200">
              {webhookCallbackUrl}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(webhookCallbackUrl);
                showToast("Copied webhook URL", "Paste this in Meta Developers → Webhooks → Page (leadgen).");
              }}
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/50 p-3 text-[11px] dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <div className="font-semibold text-emerald-900 dark:text-emerald-200">
            WhatsApp Message Preview (Template variables: {"{{1}}"} Client, {"{{2}}"} Count, {"{{3}}"} Name, {"{{4}}"} Phone, {"{{5}}"} Campaign)
          </div>
          <pre className="mt-1.5 whitespace-pre-wrap font-sans text-xs text-emerald-900 dark:text-emerald-100">
            {previewText}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={testingWa}
            onClick={() => void handleSendTestWhatsApp()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            {testingWa ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{testingWa ? "Sending..." : "Save & Send Test WhatsApp"}</span>
          </button>

          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Save WhatsApp Settings
          </button>
        </div>
      </form>
    </div>
  );
}

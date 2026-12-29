"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Link2, Network, Settings, Webhook, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function IntegrationsPage() {
  const { user } = useAuth();
  const {
    adAccounts,
    integrationSettings,
    updateIntegrationSettings,
    addLead,
    clients,
    showToast,
  } = useAdPilot();
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const defaultCallback =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/meta-webhook${user?.uid ? `?uid=${encodeURIComponent(user.uid)}` : ""}`
      : "/api/meta-webhook";
  const [webhookUrl, setWebhookUrl] = useState(
    integrationSettings.webhookUrl || defaultCallback
  );

  const healthyCount = adAccounts.filter((a) => a.permissionStatus === "Healthy").length;

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Connect Your Advertising Platforms
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Link Meta Business Portfolios, Facebook Pages, and Instagram Professional accounts via
            Meta Marketing API.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/integrations/settings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Integration Settings</span>
          </Link>
          <Link
            href="/integrations/connect"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Connect Meta Account</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Meta Ads Card */}
        <div className="flex flex-col justify-between rounded-xl border border-blue-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-blue-900/50 dark:bg-slate-900">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
                  <Network className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Meta Ads (Facebook &amp; Instagram)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Meta Marketing API v21.0
                  </p>
                </div>
              </div>
              <StatusBadge label={`${healthyCount} Connected`} variant="green" />
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Sync campaigns, ad sets, creatives, lead forms, and real-time spend metrics across
              Facebook and Instagram.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Link
              href="/integrations/connect"
              className="rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              Connect Meta Account
            </Link>
            <Link
              href="/ad-accounts"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Manage Accounts
            </Link>
          </div>
        </div>

        {/* Meta Lead Ads Webhook Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#1456db] dark:bg-slate-800 dark:text-blue-400">
                  <Webhook className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Meta Lead Ads Webhook
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Instant Form CRM Sync
                  </p>
                </div>
              </div>
              <StatusBadge
                label={integrationSettings.instantLeadWebhook ? "Active" : "Paused"}
                variant={integrationSettings.instantLeadWebhook ? "green" : "amber"}
              />
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Automatically route Facebook &amp; Instagram Instant Form submissions into AdPilot(e)
              Lead CRM.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setWebhookUrl(integrationSettings.webhookUrl || defaultCallback);
                setWebhookModalOpen(true);
              }}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Configure Webhook
            </button>
          </div>
        </div>
      </div>

      {/* Webhook Modal */}
      {webhookModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Configure Meta Lead Ads Webhook
              </h3>
              <button
                type="button"
                onClick={() => setWebhookModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Callback Endpoint
                </label>
                <input
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                Verify Token is stored server-side. Subscribed fields:{" "}
                <span className="font-mono">leadgen, page_messaging</span>.{" "}
                <Link
                  href="/settings/notifications"
                  className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                >
                  Configure Client WhatsApp Alerts →
                </Link>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={testingWebhook}
                onClick={async () => {
                  const defaultClient = clients[0];
                  const leadName = `Webhook Lead #${Math.floor(100 + Math.random() * 900)}`;
                  const leadPhone = "+91 98765 43210";
                  setTestingWebhook(true);
                  try {
                    const target = webhookUrl.trim() || "/api/meta-webhook";
                    const resp = await fetch(target, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        test: true,
                        uid: user?.uid ?? "",
                        name: leadName,
                        phone: leadPhone,
                        campaignName: "Meta Lead Form",
                      }),
                    });
                    if (resp.ok) {
                      showToast("Webhook delivered", `Endpoint accepted test payload (${resp.status}).`);
                    }
                  } catch {
                    // Local / static hosting fallback still adds test lead to CRM
                  } finally {
                    setTestingWebhook(false);
                    addLead({
                      name: leadName,
                      phone: leadPhone,
                      email: "",
                      clientId: defaultClient?.id ?? "default",
                      campaignName: "Meta Lead Form",
                    });
                  }
                }}
                className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-[#1456db] hover:bg-blue-100/70 disabled:opacity-60 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
              >
                {testingWebhook ? "Testing..." : "Test Webhook Endpoint"}
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setWebhookModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateIntegrationSettings({ webhookUrl });
                    setWebhookModalOpen(false);
                  }}
                  className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
                >
                  Save Webhook
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

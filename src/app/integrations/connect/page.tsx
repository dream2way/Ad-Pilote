"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Network,
  Sparkles,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import {
  fetchMetaDiscovery,
  getEnvMetaAppId,
  loginWithFacebookPopup,
  saveMetaSessionPages,
  saveMetaSessionToken,
  type DiscoveredMetaAccount,
  type DiscoveredMetaPage,
} from "@/lib/meta/client";

export default function ConnectMetaAccountPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    clients,
    adAccounts,
    selectedAgency,
    integrationSettings,
    updateIntegrationSettings,
    importMetaAdAccount,
    showToast,
  } = useAdPilot();

  const savedAppId = integrationSettings.metaAppId?.trim() || getEnvMetaAppId();
  const [appIdDraft, setAppIdDraft] = useState(savedAppId);
  const [editingAppId, setEditingAppId] = useState(!savedAppId);
  const [clientId, setClientId] = useState(clients[0]?.id ?? "default");

  const [connecting, setConnecting] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [discoveredAccounts, setDiscoveredAccounts] = useState<DiscoveredMetaAccount[]>([]);
  const [discoveredPages, setDiscoveredPages] = useState<DiscoveredMetaPage[]>([]);

  const effectiveAppId = (editingAppId ? appIdDraft : savedAppId).trim();

  const handleSaveAppId = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = appIdDraft.trim();
    if (!cleaned) return;
    updateIntegrationSettings({ metaAppId: cleaned });
    setEditingAppId(false);
    setError(null);
  };

  const handleFacebookConnect = async () => {
    setError(null);
    if (!effectiveAppId) {
      setEditingAppId(true);
      setError("Enter your Meta App ID first so AdPilot(e) can open the Facebook Login popup.");
      return;
    }

    if (editingAppId && appIdDraft.trim() !== savedAppId) {
      updateIntegrationSettings({ metaAppId: appIdDraft.trim() });
      setEditingAppId(false);
    }

    setConnecting(true);
    try {
      const token = await loginWithFacebookPopup(effectiveAppId);
      saveMetaSessionToken(token, user?.uid);
      setAccessToken(token);

      const { accounts, pages } = await fetchMetaDiscovery(token);
      saveMetaSessionPages(pages, user?.uid);
      setDiscoveredAccounts(accounts);
      setDiscoveredPages(pages);

      if (accounts.length === 0) {
        setError(
          "Signed in to Facebook, but no Meta Ad Accounts were returned for this user. Confirm your Facebook account has access to at least one Ad Account in Meta Business Manager."
        );
      } else {
        showToast(
          "Facebook connected",
          `Found ${accounts.length} Meta ad account(s) ready to import.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to complete Facebook authorization."
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleImportOne = async (account: DiscoveredMetaAccount) => {
    setError(null);
    setImportingId(account.id);
    try {
      await importMetaAdAccount({
        account,
        pages: discoveredPages,
        clientId,
        accessToken: accessToken ?? undefined,
      });
      router.push("/ad-accounts");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import Meta ad account.");
    } finally {
      setImportingId(null);
    }
  };

  const handleImportAll = async () => {
    setError(null);
    setImportingId("all");
    try {
      for (const account of discoveredAccounts) {
        await importMetaAdAccount({
          account,
          pages: discoveredPages,
          clientId,
          accessToken: accessToken ?? undefined,
        });
      }
      router.push("/ad-accounts");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import Meta ad accounts.");
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Connect Meta Account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sign in once with Facebook to automatically import your Meta Ad Accounts, Campaigns, Ad
            Sets, Ads, Media, and Instant Form Leads into {selectedAgency}.
          </p>
        </div>

        <Link
          href="/integrations"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All Integrations</span>
        </Link>
      </div>

      <div className="max-w-2xl space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        {/* Meta App ID Configuration */}
        {editingAppId ? (
          <form
            onSubmit={handleSaveAppId}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="meta-app-id"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Meta App ID
              </label>
              <a
                href="https://developers.facebook.com/apps"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1456db] hover:underline dark:text-blue-400"
              >
                <span>Open Meta Developers</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                id="meta-app-id"
                required
                value={appIdDraft}
                onChange={(e) => setAppIdDraft(e.target.value)}
                placeholder="e.g., 1234567890123456"
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Save App ID
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              In your Meta App settings under <strong>Facebook Login</strong>, turn on{" "}
              <strong>Login with the JavaScript SDK</strong> and add your domain under{" "}
              <strong>Allowed Domains for the JavaScript SDK</strong>.
            </p>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Meta App ID: <strong className="font-mono">{savedAppId}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEditingAppId(true)}
              className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
            >
              Change
            </button>
          </div>
        )}

        {/* Optional Workspace Selector (shown only if client workspaces exist) */}
        {clients.length > 0 ? (
          <div>
            <label
              htmlFor="target-client"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Assign to Client Workspace
            </label>
            <select
              id="target-client"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* 1-Click Facebook Login Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={connecting}
            onClick={handleFacebookConnect}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1877F2] px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1465d1] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {connecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{connecting ? "Connecting to Facebook..." : "Continue with Facebook"}</span>
          </button>

          <span className="text-[11px] text-slate-400">
            Imports Ad Accounts, Pages/IG, Campaigns, Ad Sets, Ads, Media &amp; Leads
          </span>
        </div>

        {/* Discovered Meta Ad Accounts List */}
        {discoveredAccounts.length > 0 ? (
          <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Select Meta Ad Account to Import
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {discoveredAccounts.length} account(s) and {discoveredPages.length} page(s)
                  authorized.
                </p>
              </div>

              {discoveredAccounts.length > 1 ? (
                <button
                  type="button"
                  disabled={importingId !== null}
                  onClick={handleImportAll}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1456db] px-3 text-xs font-semibold text-white transition hover:bg-[#1148b8] disabled:opacity-60"
                >
                  {importingId === "all" ? "Importing..." : "Connect All Accounts"}
                </button>
              ) : null}
            </div>

            <div className="space-y-2.5">
              {discoveredAccounts.map((acc) => {
                const alreadyConnected = adAccounts.some((existing) => existing.id === acc.id);
                const busy = importingId === acc.id || importingId === "all";
                return (
                  <div
                    key={acc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
                        <Network className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {acc.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{acc.id}</span> · {acc.businessPortfolio} ·{" "}
                          {acc.currency}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleImportOne(acc)}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1148b8] disabled:opacity-60"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Importing...</span>
                        </>
                      ) : alreadyConnected ? (
                        <span>Re-Sync Account</span>
                      ) : (
                        <span>Connect</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

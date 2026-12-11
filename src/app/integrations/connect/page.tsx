"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  Loader2,
  Network,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/format";
import {
  fetchMetaAccountById,
  fetchMetaDiscovery,
  getEnvMetaAppId,
  inspectMetaToken,
  isMetaAuthError,
  loginWithFacebookPopup,
  saveMetaSessionPages,
  saveMetaSessionToken,
  type DiscoveredMetaAccount,
  type DiscoveredMetaPage,
  type MetaTokenInfo,
} from "@/lib/meta/client";

type ConnectMethod = "facebook" | "token";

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
    saveMetaConnection,
    clearMetaConnection,
    showToast,
  } = useAdPilot();

  const [method, setMethod] = useState<ConnectMethod>("facebook");

  const savedAppId = integrationSettings.metaAppId?.trim() || getEnvMetaAppId();
  const [appIdDraft, setAppIdDraft] = useState(savedAppId);
  const [editingAppId, setEditingAppId] = useState(!savedAppId);
  const [clientId, setClientId] = useState(clients[0]?.id ?? "default");
  const effectiveClientId = clients.some((c) => c.id === clientId)
    ? clientId
    : (clients[0]?.id ?? "default");

  const [tokenInput, setTokenInput] = useState("");
  const [adAccountIdInput, setAdAccountIdInput] = useState("");
  const [rememberToken, setRememberToken] = useState(true);

  const [connecting, setConnecting] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tokenWarning, setTokenWarning] = useState<string | null>(null);

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [tokenInfo, setTokenInfo] = useState<MetaTokenInfo | null>(null);
  const [discoveredAccounts, setDiscoveredAccounts] = useState<DiscoveredMetaAccount[]>([]);
  const [discoveredPages, setDiscoveredPages] = useState<DiscoveredMetaPage[]>([]);

  const savedToken = integrationSettings.metaAccessToken?.trim() ?? "";
  const isSavedTokenPermanent =
    integrationSettings.metaTokenType === "system_user" ||
    integrationSettings.metaTokenExpiresAt === 0;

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
    setTokenWarning(null);
    if (!effectiveAppId) {
      setEditingAppId(true);
      setError(
        "Enter your Meta App ID (from developers.facebook.com — not your Ad Account ID) before continuing."
      );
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

      const [{ accounts, pages }, inspected] = await Promise.all([
        fetchMetaDiscovery(token),
        inspectMetaToken(token),
      ]);
      saveMetaSessionPages(pages, user?.uid);
      setTokenInfo(inspected);
      setDiscoveredAccounts(accounts);
      setDiscoveredPages(pages);

      saveMetaConnection({
        accessToken: token,
        pages,
        tokenInfo: inspected ?? {
          isValid: true,
          type: "user",
          expiresAt: Math.floor(Date.now() / 1000) + 7200,
          neverExpires: false,
        },
        rememberToken: true,
      });

      setTokenWarning(
        "Facebook Login Popup issues a temporary (~1–2 hour) browser session token. For a permanent one-time connection that never expires, switch to 'Access Token + Ad Account ID' and paste a Meta Business Manager System User Token."
      );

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

  const handleTokenConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTokenWarning(null);
    const cleanedToken = tokenInput.trim();
    const cleanedAccountId = adAccountIdInput.trim();
    if (!cleanedToken) {
      setError("Paste a Meta Access Token first.");
      return;
    }

    setConnecting(true);
    try {
      const [result, inspected] = await Promise.all([
        cleanedAccountId
          ? fetchMetaAccountById(cleanedAccountId, cleanedToken)
          : fetchMetaDiscovery(cleanedToken),
        inspectMetaToken(cleanedToken),
      ]);

      saveMetaSessionToken(cleanedToken, user?.uid, rememberToken);
      saveMetaSessionPages(result.pages, user?.uid, rememberToken);
      setAccessToken(cleanedToken);
      setTokenInfo(inspected);
      setDiscoveredAccounts(result.accounts);
      setDiscoveredPages(result.pages);

      saveMetaConnection({
        accessToken: cleanedToken,
        pages: result.pages,
        tokenInfo: inspected,
        rememberToken,
      });

      if (inspected && !inspected.neverExpires && inspected.expiresAt) {
        const expText = new Date(inspected.expiresAt * 1000).toLocaleString();
        setTokenWarning(
          `Note: Meta reports this is a temporary token that expires on ${expText}. For a one-time connection that never expires, generate a System User Token with Expiration = "Never" in Meta Business Manager.`
        );
      }

      if (cleanedAccountId && result.accounts.length === 1) {
        await importMetaAdAccount({
          account: result.accounts[0],
          pages: result.pages,
          clientId: effectiveClientId,
          accessToken: cleanedToken,
          tokenInfo: inspected,
          rememberToken,
        });
        router.push("/ad-accounts");
        return;
      }

      if (result.accounts.length === 0) {
        setError(
          "Token is valid, but no Meta Ad Accounts were returned. Try entering a specific Ad Account ID (e.g., 5581512175303318)."
        );
      } else {
        showToast(
          "Meta token verified",
          `Found ${result.accounts.length} Meta ad account(s) ready to import.`
        );
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : "Could not verify Meta Access Token or fetch Ad Account.";
      if (isMetaAuthError(err)) {
        setError(
          `${rawMsg} — Temporary Graph API Explorer and Facebook Login tokens expire after 1–2 hours. To connect only once and manage permanently, generate a System User Access Token with Expiration set to "Never" in Meta Business Settings.`
        );
      } else {
        setError(rawMsg);
      }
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
        clientId: effectiveClientId,
        accessToken: accessToken ?? undefined,
        tokenInfo,
        rememberToken,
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
          clientId: effectiveClientId,
          accessToken: accessToken ?? undefined,
          tokenInfo,
          rememberToken,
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
            Import your Meta Ad Accounts, Campaigns, Ad Sets, Ads, Media, and Instant Form Leads into{" "}
            {selectedAgency}.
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
        {savedToken ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div className="flex items-start gap-2.5 text-emerald-800 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="font-semibold">
                  {isSavedTokenPermanent
                    ? "Permanent Meta Connection Saved (Never Expires)"
                    : "Meta Connection Saved in Workspace"}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-700/90 dark:text-emerald-300/90">
                  {integrationSettings.metaTokenExpiresAt &&
                  integrationSettings.metaTokenExpiresAt > 0
                    ? `Expires on ${new Date(
                        integrationSettings.metaTokenExpiresAt * 1000
                      ).toLocaleString()} — replace with a System User Token for never-expiring access.`
                    : "Your saved token stays active across browser restarts so you can sync & manage accounts without reconnecting."}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearMetaConnection}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <Trash2 className="h-3 w-3 text-rose-500" />
              <span>Clear Token</span>
            </button>
          </div>
        ) : null}

        {/* Connection Method Tabs */}
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMethod("facebook");
              setError(null);
            }}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition",
              method === "facebook"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            )}
          >
            Facebook Login Popup
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod("token");
              setError(null);
            }}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition",
              method === "token"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            )}
          >
            Access Token + Ad Account ID
          </button>
        </div>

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
              value={effectiveClientId}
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

        {tokenWarning ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{tokenWarning}</span>
          </div>
        ) : null}

        {method === "facebook" ? (
          <div className="space-y-4">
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
                    Meta App ID (from Meta Developers — not an Ad Account ID)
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
                    placeholder="e.g., 1891848998617503"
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
                  In Meta App settings under <strong>Facebook Login</strong>, turn on{" "}
                  <strong>Login with the JavaScript SDK</strong> and add{" "}
                  <code>https://www.adpilotboost.com</code> under{" "}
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

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-[11px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              <strong>Want to connect once and never reconnect every day?</strong> Facebook Login
              Popup issues a short-lived (~1–2 hour) token. Switch to{" "}
              <button
                type="button"
                onClick={() => {
                  setMethod("token");
                  setError(null);
                }}
                className="font-semibold underline"
              >
                Access Token + Ad Account ID
              </button>{" "}
              and paste a permanent <strong>System User Token</strong> (Expiration = Never).
            </div>
          </div>
        ) : (
          <form onSubmit={handleTokenConnect} className="space-y-4">
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3.5 text-[11px] text-slate-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">
                  One-Time Permanent Connection Guide (Never Expires)
                </span>
                <a
                  href="https://business.facebook.com/settings/system-users"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                >
                  <span>Open Business System Users</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <ol className="mt-1.5 list-inside list-decimal space-y-1 text-slate-600 dark:text-slate-300">
                <li>
                  In <strong>Meta Business Settings → Users → System Users</strong>, create or
                  select an <strong>Admin</strong> System User.
                </li>
                <li>
                  Click <strong>Assign Assets</strong> and grant <strong>Full Control</strong> to
                  your Ad Accounts &amp; Facebook Pages.
                </li>
                <li>
                  Click <strong>Generate New Token</strong>, choose your App, set{" "}
                  <strong>Expiration = Never</strong>, and enable{" "}
                  <code>ads_read</code>, <code>ads_management</code>, <code>leads_retrieval</code>,{" "}
                  <code>pages_show_list</code>, <code>instagram_basic</code>.
                </li>
              </ol>
            </div>

            <div>
              <label
                htmlFor="direct-ad-account-id"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Meta Ad Account ID (optional — auto-discovers all accounts if left blank)
              </label>
              <input
                id="direct-ad-account-id"
                value={adAccountIdInput}
                onChange={(e) => setAdAccountIdInput(e.target.value)}
                placeholder="e.g., 5581512175303318 or act_5581512175303318"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="meta-access-token"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Meta Access Token (Permanent System User Token recommended) *
                </label>
                <a
                  href="https://business.facebook.com/settings/system-users"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1456db] hover:underline dark:text-blue-400"
                >
                  <span>Meta System Users</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <input
                id="meta-access-token"
                required
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste permanent System User EAAG... token"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberToken}
                  onChange={(e) => setRememberToken(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#1456db] focus:ring-[#1456db]"
                />
                <span>
                  {rememberToken
                    ? "Keep connected permanently — saves token in your private workspace (browser + Firestore) so you only connect once and don't have to reconnect every day."
                    : "Session only — token stays only in memory for this browser session."}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={connecting}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1456db] px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1148b8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {connecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>
                {connecting ? "Fetching from Meta..." : "Fetch & Connect Ad Account"}
              </span>
            </button>
          </form>
        )}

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

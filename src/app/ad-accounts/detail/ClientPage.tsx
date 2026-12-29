"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CreditCard, Link2, Megaphone, PlusCircle, RefreshCw, Settings2, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { getLocalMetaTelemetry } from "@/lib/telemetry/client";
import { AddFundModal } from "@/components/AddFundModal";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatAccountFundSummary, formatExactINR, formatINR } from "@/lib/format";

export default function AdAccountDetailsPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { adAccounts, campaigns, syncAdAccount, reconnectAdAccount } = useAdPilot();
  const [addFundOpen, setAddFundOpen] = useState(false);

  const account = adAccounts.find((a) => a.id === id) ?? adAccounts[0];

  if (!account) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No Meta ad account selected.{" "}
        <Link href="/ad-accounts" className="font-semibold text-[#1456db] hover:underline">
          Back to Ad Accounts
        </Link>
      </div>
    );
  }
  const utilization =
    Math.round((account.spend30d / Math.max(account.monthlySpendCap, 1)) * 1000) / 10;

  const accountCampaigns = campaigns.filter((c) => c.adAccountId === account.id);
  const activeSubtitle =
    accountCampaigns.length > 0
      ? [...new Set(accountCampaigns.map((c) => c.objective))].slice(0, 2).join(" · ")
      : "No active campaigns";

  const telemetryEvents = getLocalMetaTelemetry();
  const telemetryTotal = telemetryEvents.length;
  const telemetryErrors = telemetryEvents.filter((e) => e.isError).length;
  const syncHealthPct =
    telemetryTotal > 0
      ? `${(((telemetryTotal - telemetryErrors) / telemetryTotal) * 100).toFixed(1)}%`
      : account.permissionStatus === "Healthy"
        ? "Ready"
        : account.permissionStatus === "Permission Warning"
          ? "Check Perms"
          : "0.0%";

  const syncBadgeTone =
    account.permissionStatus === "Healthy"
      ? "green"
      : account.permissionStatus === "Auth Expired"
        ? "red"
        : "amber";

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {account.name} ({account.id})
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Meta Business Portfolio: {account.businessPortfolio} · Currency: {account.currency} ·{" "}
            {account.timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {account.permissionStatus === "Auth Expired" ? (
            <Link
              href="/integrations/connect"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Reconnect Meta Token</span>
            </Link>
          ) : account.permissionStatus !== "Healthy" ? (
            <button
              type="button"
              onClick={() => reconnectAdAccount(account.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Reconnect OAuth</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setAddFundOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Add Fund</span>
          </button>
          <button
            type="button"
            onClick={() => syncAdAccount(account.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync Now</span>
          </button>
          <Link
            href="/ad-accounts"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Accounts</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {(() => {
          const fund = formatAccountFundSummary(account);
          return (
            <KpiCard
              label="Ads Fund / Balance"
              value={fund.primary}
              subtitle={fund.secondary ?? (account.isPrepayAccount ? "Prepaid" : "Meta Billing")}
              badge={account.accountStatusCode === 3 ? "Payment Due" : undefined}
              badgeTone="red"
              icon={<Wallet className="h-4 w-4" />}
            />
          );
        })()}
        <KpiCard
          label="Monthly Spend Cap"
          value={formatINR(account.monthlySpendCap)}
          subtitle={`${utilization}% utilized`}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <KpiCard
          label="30-Day Spend"
          value={formatExactINR(account.spend30d)}
          valueColor="blue"
          subtitle={`Last sync ${account.lastSync}`}
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Campaigns"
          value={String(account.activeCampaigns)}
          subtitle={activeSubtitle}
          icon={<Megaphone className="h-4 w-4" />}
        />
        <KpiCard
          label="API Sync Health"
          value={syncHealthPct}
          badge={account.permissionStatus}
          badgeTone={syncBadgeTone}
          subtitle={`Last sync ${account.lastSync}`}
          icon={<Settings2 className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Connected Assets &amp; Permissions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Facebook Pages, Instagram accounts, and active pixels linked to {account.id}.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Asset Type</th>
                <th className="px-3 py-3">Asset Name</th>
                <th className="px-3 py-3">Identifier</th>
                <th className="px-3 py-3">Role / Permission</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {account.assets.length > 0 ? (
                account.assets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {asset.assetType}
                    </td>
                    <td className="px-3 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {asset.assetName}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {asset.identifier}
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                      {asset.rolePermission}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={asset.status} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    No active assets synced. Reconnect Meta OAuth permissions to inspect linked
                    Pages and Pixels.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar total={account.assets.length} />
      </div>
      <AddFundModal
        account={addFundOpen ? account : null}
        onClose={() => setAddFundOpen(false)}
      />
    </div>
  );
}

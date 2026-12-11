"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, ShieldCheck, Wallet, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { cn, formatAccountFundSummary } from "@/lib/format";
import { getMetaBillingUrl } from "@/lib/meta/client";
import type { MetaAdAccount } from "@/lib/types";

interface AddFundModalProps {
  account: MetaAdAccount | null;
  onClose: () => void;
}

export function AddFundModal({ account, onClose }: AddFundModalProps) {
  const { adAccounts, syncAdAccount, syncingInsights } = useAdPilot();
  const [amountInput, setAmountInput] = useState<string>("");
  const [amountError, setAmountError] = useState<string>("");
  const [popupOpened, setPopupOpened] = useState(false);
  const amountInputRef = useRef<HTMLInputElement>(null);

  const liveAccount = account
    ? (adAccounts.find((a) => a.id === account.id) ?? account)
    : null;

  useEffect(() => {
    if (!popupOpened || !liveAccount) return;
    const onFocus = () => {
      if (liveAccount.permissionStatus === "Healthy") {
        syncAdAccount(liveAccount.id, { silent: true });
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [popupOpened, liveAccount, syncAdAccount]);

  if (!liveAccount) return null;

  const fund = formatAccountFundSummary(liveAccount);
  const billingUrl = getMetaBillingUrl(liveAccount.id);
  const currencyCode = liveAccount.currency.split(/\s+/)[0].toUpperCase();
  const currencySymbol = currencyCode === "INR" ? "₹" : `${currencyCode} `;
  const parsedAmount = Number(amountInput);
  const hasValidAmount = amountInput.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleClose = () => {
    setAmountInput("");
    setAmountError("");
    setPopupOpened(false);
    onClose();
  };

  const handleOpenMetaPopup = () => {
    if (!hasValidAmount) {
      setAmountError("Please enter a valid top-up amount greater than 0.");
      amountInputRef.current?.focus();
      return;
    }
    setAmountError("");
    const width = 560;
    const height = 740;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const win = window.open(
      billingUrl,
      "meta_ads_billing",
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );
    if (!win) {
      window.open(billingUrl, "_blank", "noopener,noreferrer");
    }
    setPopupOpened(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
              <Wallet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Add Ads Fund — {liveAccount.name}
              </h3>
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {liveAccount.id} · {liveAccount.currency}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Add Fund modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Current Meta Balance
            </span>
            {syncingInsights ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1456db]">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Refreshing...</span>
              </span>
            ) : null}
          </div>
          <div
            className={cn(
              "mt-1 text-xl font-bold tabular-nums",
              fund.tone === "emerald"
                ? "text-emerald-600 dark:text-emerald-400"
                : fund.tone === "rose"
                  ? "text-rose-600 dark:text-rose-400"
                  : fund.tone === "amber"
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-slate-900 dark:text-white"
            )}
          >
            {fund.primary}
          </div>
          {fund.secondary ? (
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {fund.secondary}
            </div>
          ) : null}
        </div>

        <div className="mt-4">
          <label
            htmlFor="add-fund-amount-input"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Top-Up Amount (to enter in Meta checkout)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-500 dark:text-slate-400">
              {currencySymbol}
            </span>
            <input
              ref={amountInputRef}
              id="add-fund-amount-input"
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (amountError) setAmountError("");
              }}
              placeholder="Enter amount (e.g. 1500)"
              className={cn(
                "h-10 w-full rounded-lg border bg-white pr-3.5 text-sm font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-white",
                currencySymbol.length > 2 ? "pl-14" : "pl-8",
                amountError
                  ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                  : "border-slate-200 focus:border-[#1456db] focus:ring-[#1456db]/20 dark:border-slate-700"
              )}
            />
          </div>
          {amountError ? (
            <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {amountError}
            </p>
          ) : null}
        </div>

        <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-blue-200/70 bg-blue-50/50 p-3 text-[11px] text-slate-600 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1456db] dark:text-blue-400" />
          <span>
            Meta requires UPI/Card payments to complete inside its secure popup window. Keep this
            window open — AdPilot(e) will auto-refresh your balance when you return.
          </span>
        </div>

        {popupOpened ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-[11px] font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              Meta payment popup opened
              {hasValidAmount
                ? ` (target ${currencySymbol}${parsedAmount.toLocaleString("en-IN")})`
                : ""}
              . Click <strong>I Paid — Sync Balance</strong> after paying.
            </span>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={syncingInsights}
            onClick={() => syncAdAccount(liveAccount.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", syncingInsights && "animate-spin")} />
            <span>{popupOpened ? "I Paid — Sync Balance" : "Sync Balance"}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleOpenMetaPopup}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              <span>Open Meta Payment Popup</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";

const OAUTH_STEPS = [
  "1. Authorize Meta",
  "2. Business Portfolio",
  "3. Pages & IG",
  "4. Ad Accounts",
];

export default function ConnectMetaAccountPage() {
  const router = useRouter();
  const { clients, connectMetaAccount } = useAdPilot();
  const [activeStep, setActiveStep] = useState(0);

  const [portfolio, setPortfolio] = useState("Dream2Way Digital BM (bm_992014)");
  const [fbPage, setFbPage] = useState("SKV Mattress Official");
  const [igHandle, setIgHandle] = useState("@skvmattress.in");
  const [adAccount, setAdAccount] = useState("SKV Primary (act_849201442 · INR)");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "skv-mattress");

  const handleConfirm = () => {
    connectMetaAccount({
      businessPortfolio: portfolio,
      facebookPage: fbPage,
      instagramHandle: igHandle,
      adAccountLabel: adAccount,
      clientId,
    });
    router.push("/ad-accounts");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Interactive Meta OAuth Simulation: Access tokens are never displayed in the UI." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Connect Meta Account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Authorize Dream2Way Digital to access your Meta Business Portfolios, Pages, and Ad
            Accounts.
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

      <div className="max-w-4xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        {/* Step Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {OAUTH_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setActiveStep(idx)}
              className={cn(
                "rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                activeStep === idx
                  ? "bg-[#eef4ff] text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400"
                  : idx < activeStep
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {activeStep === 0
            ? "Select Business Portfolio & Assets (Simulated OAuth)"
            : activeStep === 1
              ? "Step 2: Choose Meta Business Portfolio"
              : activeStep === 2
                ? "Step 3: Link Facebook Page & Instagram Professional Account"
                : "Step 4: Select Ad Account & Client Workspace Mapping"}
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(activeStep === 0 || activeStep === 1) && (
            <div className={activeStep === 1 ? "md:col-span-2" : undefined}>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Business Portfolio
              </label>
              <select
                value={portfolio}
                onChange={(e) => setPortfolio(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>Dream2Way Digital BM (bm_992014)</option>
                <option>XYZ Wellness BM (bm_774102)</option>
                <option>ABC Retail Portfolio (bm_330192)</option>
              </select>
            </div>
          )}

          {(activeStep === 0 || activeStep === 2) && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Facebook Page
              </label>
              <select
                value={fbPage}
                onChange={(e) => setFbPage(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>SKV Mattress Official</option>
                <option>ABC Electronics India</option>
                <option>XYZ Fitness Studio</option>
              </select>
            </div>
          )}

          {(activeStep === 0 || activeStep === 2) && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Instagram Professional Account
              </label>
              <select
                value={igHandle}
                onChange={(e) => setIgHandle(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>@skvmattress.in</option>
                <option>@abcelectronics.in</option>
                <option>@xyzfitness.in</option>
              </select>
            </div>
          )}

          {(activeStep === 0 || activeStep === 3) && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ad Account
              </label>
              <select
                value={adAccount}
                onChange={(e) => setAdAccount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>SKV Primary (act_849201442 · INR)</option>
                <option>SKV Expansion (act_992014811 · INR)</option>
                <option>ABC Retail (act_391048219 · INR)</option>
              </select>
            </div>
          )}

          {activeStep === 3 && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Map to Client Workspace
              </label>
              <select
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
          )}
        </div>

        <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Requested Meta Permissions
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-mono text-[11px]">
              ads_read, ads_management, leads_retrieval, pages_show_list, instagram_basic
            </span>{" "}
            (Token stored securely server-side; never exposed in UI).
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Target Workspace:{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {clients.find((c) => c.id === clientId)?.name ?? "SKV Mattress"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activeStep > 0 && activeStep < 3 ? (
              <button
                type="button"
                onClick={() => setActiveStep((s) => Math.min(3, s + 1))}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Next Step
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Confirm Meta Connection</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

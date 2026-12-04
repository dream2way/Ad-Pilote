"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/format";

type PlanId = "free" | "pro" | "agency";

interface SubscriptionPlan {
  id: PlanId;
  tierLabel: string;
  tierAccent: "slate" | "blue";
  name: string;
  description: string;
  features: string[];
  switchLabel: string;
}

const PLANS: SubscriptionPlan[] = [
  {
    id: "free",
    tierLabel: "FREE",
    tierAccent: "slate",
    name: "Starter Tier",
    description: "For solo founders testing Meta Ads.",
    features: [
      "1 Meta Ad Account",
      "Basic Analytics Dashboard",
      "Standard CSV Exports",
    ],
    switchLabel: "Downgrade to Free",
  },
  {
    id: "pro",
    tierLabel: "PRO",
    tierAccent: "blue",
    name: "Growth Tier",
    description: "For growing brands and performance marketers.",
    features: [
      "Up to 5 Meta Ad Accounts",
      "AdPilot AI Insights & Chat",
      "Lead Management CRM & Kanban",
    ],
    switchLabel: "Switch to Pro",
  },
  {
    id: "agency",
    tierLabel: "AGENCY",
    tierAccent: "blue",
    name: "Agency Suite",
    description: "Full multi-client workspaces and AI automation.",
    features: [
      "Up to 25 Client Workspaces",
      "Visual AI Automation Builder",
      "White-label PDF Reports & Team Roles",
    ],
    switchLabel: "Switch to Agency",
  },
];

export default function SubscriptionPlansPage() {
  const { showToast } = useAdPilot();
  const [activePlan, setActivePlan] = useState<PlanId>("agency");

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.id === activePlan) return;
    setActivePlan(plan.id);
    showToast("Subscription tier updated", `Switched workspace plan to ${plan.name} (Prototype Mode).`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Plan Comparison: Final commercial pricing is configured at checkout or via Dream2Way Digital sales." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Subscription Plans
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose the tier that matches your business or agency Meta Ads scale.
          </p>
        </div>

        <Link
          href="/billing"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Billing</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === activePlan;
          return (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col justify-between rounded-xl border bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition dark:bg-slate-900",
                isCurrent
                  ? "border-[#1456db] ring-1 ring-[#1456db]/15 dark:border-blue-500 dark:ring-blue-500/20"
                  : "border-slate-200/90 dark:border-slate-800"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "text-[11px] font-semibold uppercase tracking-wide",
                      plan.tierAccent === "blue"
                        ? "text-[#1456db] dark:text-blue-400"
                        : "text-slate-500 dark:text-slate-400"
                    )}
                  >
                    {plan.tierLabel}
                  </span>

                  {isCurrent ? <StatusBadge label="Current Plan" variant="green" /> : null}
                </div>

                <h2 className="mt-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {plan.name}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {plan.description}
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-slate-500 dark:text-slate-400">
                        •
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan)}
                className={cn(
                  "mt-5 inline-flex h-9 w-full items-center justify-center rounded-lg px-4 text-xs font-semibold transition",
                  isCurrent
                    ? "bg-[#1456db] text-white hover:bg-[#1148b8]"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                )}
              >
                {isCurrent ? "Current Active Plan" : plan.switchLabel}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

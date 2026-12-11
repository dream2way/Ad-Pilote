"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Workflow } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import type { SafetyMode } from "@/lib/types";

const TRIGGER_METRIC_MAP: Record<string, string> = {
  "Cost Per Lead exceeds threshold": "CPL >",
  "ROAS exceeds target for 3 days": "ROAS >",
  "CTR drops below benchmark": "CTR <",
  "Daily Spend pacing > 115%": "Spend >",
};

export default function CreateAutomationWorkflowPage() {
  const router = useRouter();
  const { addAutomationRule, automationRules, clients, selectedClientId } = useAdPilot();

  const [ruleName, setRuleName] = useState("Weekend CPL Protection");
  const [safetyModeLabel, setSafetyModeLabel] = useState("Recommend (Require Approval)");
  const [triggerEvent, setTriggerEvent] = useState("Cost Per Lead exceeds threshold");
  const [thresholdValue, setThresholdValue] = useState("₹380");

  const mappedSafety: SafetyMode = safetyModeLabel.startsWith("Observe")
    ? "Observe"
    : safetyModeLabel.startsWith("Execute")
      ? "Execute"
      : "Recommend";

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const prefix = TRIGGER_METRIC_MAP[triggerEvent] ?? "CPL >";
    const activeClient =
      selectedClientId !== "all"
        ? clients.find((c) => c.id === selectedClientId)?.name
        : undefined;
    const created = addAutomationRule({
      name: ruleName.trim() || "Untitled Automation Rule",
      clientScope: activeClient ?? "All Clients",
      trigger: `${prefix} ${thresholdValue.trim() || "₹380"}`,
      safetyMode: mappedSafety,
    });
    router.push(`/automation/builder?id=${created.id}`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create Automation Workflow
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Define rule metadata, safety mode, and spending limits before building workflow nodes.
          </p>
        </div>

        <Link
          href={
            automationRules[0]
              ? `/automation/builder?id=${automationRules[0].id}`
              : "/automation/builder"
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Workflow className="h-3.5 w-3.5" />
          <span>Open Visual Builder</span>
        </Link>
      </div>

      <form
        onSubmit={handleContinue}
        className="max-w-3xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Rule Name *
            </label>
            <input
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Execution Safety Mode
            </label>
            <select
              value={safetyModeLabel}
              onChange={(e) => setSafetyModeLabel(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>Recommend (Require Approval)</option>
              <option>Observe (Alerts Only)</option>
              <option>Execute (Auto within ±15% Cap)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Trigger Event
            </label>
            <select
              value={triggerEvent}
              onChange={(e) => setTriggerEvent(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>Cost Per Lead exceeds threshold</option>
              <option>ROAS exceeds target for 3 days</option>
              <option>CTR drops below benchmark</option>
              <option>Daily Spend pacing &gt; 115%</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Threshold Value
            </label>
            <input
              value={thresholdValue}
              onChange={(e) => setThresholdValue(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <span>Continue to Workflow Builder</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}

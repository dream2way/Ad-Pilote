"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { formatINR } from "@/lib/format";
import type { Campaign, CampaignStatus } from "@/lib/types";

function EditCampaignForm({ campaign }: { campaign: Campaign }) {
  const router = useRouter();
  const { updateCampaign } = useAdPilot();

  const [name, setName] = useState(campaign.name);
  const [status, setStatus] = useState<CampaignStatus>(campaign.status);
  const [budget, setBudget] = useState(formatINR(campaign.dailyBudget));
  const [bidStrategy, setBidStrategy] = useState(campaign.bidStrategy);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBudget = Number(budget.replace(/[^0-9.]/g, ""));
    const numericBudget =
      Number.isFinite(parsedBudget) && parsedBudget > 0
        ? Math.max(500, parsedBudget)
        : campaign.dailyBudget;
    updateCampaign(campaign.id, {
      name: name.trim() || campaign.name,
      status,
      dailyBudget: numericBudget,
      bidStrategy,
    });
    router.push(`/campaigns/detail?id=${campaign.id}`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Edit Campaign — {campaign.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Modify campaign name, daily budget, status, and spending limits.
          </p>
        </div>

        <Link
          href={`/campaigns/detail?id=${campaign.id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Details</span>
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-4xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Campaign Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CampaignStatus)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>Active</option>
              <option>Paused</option>
              <option>Draft</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Daily Budget (₹)
            </label>
            <input
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Bid Strategy
            </label>
            <select
              value={bidStrategy}
              onChange={(e) => setBidStrategy(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {![
                "Highest Volume",
                "Lowest Cost",
                "Cost Cap",
                "ROAS Goal",
              ].includes(bidStrategy) ? (
                <option value={bidStrategy}>{bidStrategy}</option>
              ) : null}
              <option>Highest Volume</option>
              <option>Lowest Cost</option>
              <option>Cost Cap</option>
              <option>ROAS Goal</option>
            </select>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Link
            href={`/campaigns/detail?id=${campaign.id}`}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function EditCampaignPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { campaigns } = useAdPilot();

  const campaign = campaigns.find((c) => c.id === id) ?? campaigns[0];

  if (!campaign) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No campaign found.{" "}
        <Link href="/campaigns" className="font-semibold text-[#1456db] hover:underline">
          Back to Campaigns
        </Link>
      </div>
    );
  }

  return <EditCampaignForm key={campaign.id} campaign={campaign} />;
}

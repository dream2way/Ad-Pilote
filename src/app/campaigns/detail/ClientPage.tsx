"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Pause, Pencil, Play, Sparkles, Trash2, TrendingDown, Users, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatExactINR, formatINR } from "@/lib/format";

export default function CampaignDetailsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { campaigns, adSets, toggleCampaignStatus, deleteCampaign } = useAdPilot();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const campaign = id ? campaigns.find((c) => c.id === id) : campaigns[0];

  if (!campaign) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {id ? `Campaign "${id}" was not found or was replaced by a live Meta sync.` : "No campaign found."}{" "}
        <Link href="/campaigns" className="font-semibold text-[#1456db] hover:underline">
          Back to Campaigns
        </Link>
      </div>
    );
  }

  const childAdSets = adSets.filter((a) => a.campaignId === campaign.id);

  const isCallCampaign =
    campaign.objective === "Leads" &&
    (childAdSets.some((s) => s.optimizationGoal === "QUALITY_CALL") ||
      campaign.name.toLowerCase().includes("call"));

  const isWebsiteLeads =
    campaign.objective === "Leads" &&
    !isCallCampaign &&
    childAdSets.some(
      (s) => s.optimizationGoal === "OFFSITE_CONVERSIONS" || s.optimizationGoal === "LINK_CLICKS"
    );

  const leadsObjectiveMode = isCallCampaign
    ? "(Direct Phone Call)"
    : isWebsiteLeads
      ? "(Website Leads)"
      : "(Instant Forms)";

  const resultsTitle =
    campaign.objective === "Sales"
      ? "Sales Generated"
      : campaign.objective === "Conversions"
        ? "Conversions"
        : "Leads Generated";

  const costTitle =
    campaign.objective === "Sales"
      ? "Cost Per Sale"
      : campaign.objective === "Conversions"
        ? "Cost Per Conversion"
        : "Cost Per Lead";

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {campaign.name}
            </h1>
            {campaign.status === "Draft" ? (
              <StatusBadge label="Local Draft" variant="amber" />
            ) : null}
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Client: {campaign.clientName} · ID: {campaign.id} · Objective: {campaign.objective}{" "}
            {campaign.objective === "Leads" ? leadsObjectiveMode : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {campaign.status === "Draft" || Boolean(campaign.aiDraft) ? (
            <Link
              href={`/campaigns/new?mode=ai&draftId=${campaign.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 text-xs font-semibold text-[#1456db] transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Edit in AI Builder</span>
            </Link>
          ) : null}
          {campaign.status === "Draft" ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Draft</span>
            </button>
          ) : null}
          <Link
            href={`/campaigns/edit?id=${campaign.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Campaign</span>
          </Link>
          <button
            type="button"
            onClick={() => toggleCampaignStatus(campaign.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            {campaign.status === "Active" ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Campaign</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume Campaign</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Amount Spent"
          value={formatExactINR(campaign.spent)}
          valueColor="blue"
          subtitle={`${formatINR(campaign.dailyBudget)} ${campaign.budgetType === "Lifetime Budget" ? "lifetime" : "/ day"}`}
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label={resultsTitle}
          value={String(campaign.results)}
          subtitle={campaign.status}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label={costTitle}
          value={campaign.cpl ? formatExactINR(campaign.cpl) : "—"}
          subtitle={`${campaign.ctr.toFixed(2)}% CTR`}
          icon={<TrendingDown className="h-4 w-4" />}
        />
        <KpiCard
          label="ROAS"
          value={campaign.roas ? `${campaign.roas.toFixed(1)}x` : "—"}
          subtitle={`Freq ${campaign.frequency.toFixed(1)}`}
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Ad Sets in Campaign
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Breakdown of audience performance inside {campaign.name}.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Ad Set Name</th>
                <th className="px-3 py-3">Placement</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Budget</th>
                <th className="px-3 py-3">Spent</th>
                <th className="px-3 py-3">Leads</th>
                <th className="px-5 py-3 text-right">CPL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {childAdSets.map((set) => (
                <tr key={set.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/ad-sets/detail?id=${set.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {set.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{set.placement}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge label={set.status} />
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {set.dailyBudget <= 0 && campaign.cboEnabled && campaign.dailyBudget > 0
                      ? `CBO (${formatINR(campaign.dailyBudget, Number.isInteger(campaign.dailyBudget) ? 0 : 2)}/day)`
                      : `${formatINR(set.dailyBudget, Number.isInteger(set.dailyBudget) ? 0 : 2)}/day`}
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(set.spent)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {set.results}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {set.cpl ? formatExactINR(set.cpl) : "—"}
                  </td>
                </tr>
              ))}
              {childAdSets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    No ad sets linked to this campaign yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={childAdSets.length} />
      </div>

      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Delete Draft &ldquo;{campaign.name}&rdquo;?
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              This removes the saved local draft ({campaign.id}) along with its draft ad set and ad
              creative from AdPilot.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCampaign(campaign.id);
                  setConfirmDelete(false);
                  router.push("/campaigns");
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete Draft
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

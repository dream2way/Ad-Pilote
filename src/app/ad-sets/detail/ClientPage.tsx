"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CreditCard,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatExactINR, formatINR } from "@/lib/format";

export default function AdSetDetailsPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { adSets, ads, campaigns, updateAdSet, toggleAdSetStatus } = useAdPilot();

  const adSet = id ? adSets.find((s) => s.id === id) : adSets[0];

  const [editOpen, setEditOpen] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(adSet?.dailyBudget ?? 0));
  const [locationsDraft, setLocationsDraft] = useState(adSet?.locations ?? "");
  const [ageDraft, setAgeDraft] = useState(adSet?.ageRange ?? "");
  const [placementDraft, setPlacementDraft] = useState(adSet?.placement ?? "");

  if (!adSet) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {id ? `Ad Set "${id}" was not found.` : "No ad set found."}{" "}
        <Link href="/ad-sets" className="font-semibold text-[#1456db] hover:underline">
          Back to Ad Sets
        </Link>
      </div>
    );
  }

  const childAds = ads.filter((ad) => ad.adSetId === adSet.id);

  const resultsLabel =
    adSet.optimizationGoal === "Sales"
      ? "Sales"
      : adSet.optimizationGoal === "Conversions"
        ? "Conversions"
        : "Leads";

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBudget = Number(budgetDraft.replace(/[^0-9.]/g, ""));
    updateAdSet(adSet.id, {
      dailyBudget:
        Number.isFinite(parsedBudget) && parsedBudget > 0
          ? Math.max(500, parsedBudget)
          : adSet.dailyBudget,
      locations: locationsDraft.trim() || adSet.locations,
      ageRange: ageDraft.trim() || adSet.ageRange,
      placement: placementDraft,
    });
    setEditOpen(false);
  };

  const parentCampaign = campaigns.find((c) => c.id === adSet.campaignId);
  const cboDailyBudget =
    adSet.dailyBudget <= 0 && parentCampaign?.cboEnabled && parentCampaign.dailyBudget > 0
      ? parentCampaign.dailyBudget
      : null;

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {adSet.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Parent Campaign:{" "}
            <Link
              href={`/campaigns/detail?id=${adSet.campaignId}`}
              className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
            >
              {adSet.campaignName}
            </Link>{" "}
            · {adSet.clientName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setBudgetDraft(String(adSet.dailyBudget));
              setLocationsDraft(adSet.locations);
              setAgeDraft(adSet.ageRange);
              setPlacementDraft(adSet.placement);
              setEditOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Targeting</span>
          </button>
          <button
            type="button"
            onClick={() => toggleAdSetStatus(adSet.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {adSet.status === "Active" ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume</span>
              </>
            )}
          </button>
          <Link
            href="/ad-sets"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Ad Sets</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Daily Budget"
          value={
            cboDailyBudget !== null
              ? `CBO (${formatINR(cboDailyBudget, Number.isInteger(cboDailyBudget) ? 0 : 2)})`
              : formatINR(adSet.dailyBudget, Number.isInteger(adSet.dailyBudget) ? 0 : 2)
          }
          icon={<CreditCard className="h-4 w-4" />}
        />
        <KpiCard
          label="Amount Spent"
          value={formatExactINR(adSet.spent)}
          valueColor="blue"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label={resultsLabel}
          value={String(adSet.results)}
          badge={adSet.cpl ? `${formatExactINR(adSet.cpl)} CPL` : "Pending"}
          badgeTone="green"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="CTR"
          value={`${adSet.ctr.toFixed(2)}%`}
          subtitle={`${adSet.clicks.toLocaleString("en-IN")} clicks`}
          icon={<MousePointerClick className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Locations</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {adSet.locations}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Age &amp; Gender
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {adSet.ageRange} · {adSet.gender}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Schedule</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {adSet.schedule}
          </div>
        </div>
      </div>

      {childAds.length > 0 ? (
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Ads in Ad Set
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Creatives delivering under {adSet.name}.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Ad Name</th>
                  <th className="px-3 py-3">Format</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">CTR</th>
                  <th className="px-5 py-3 text-right">Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {childAds.map((ad) => (
                  <tr key={ad.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold">
                      <Link
                        href={`/ads/detail?id=${ad.id}`}
                        className="text-[#1456db] hover:underline dark:text-blue-400"
                      >
                        {ad.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{ad.format}</td>
                    <td className="px-3 py-3.5">
                      <StatusBadge label={ad.status} />
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                      {ad.ctr.toFixed(2)}%
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatExactINR(ad.spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Edit Targeting &amp; Budget — {adSet.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Locations
                </label>
                <input
                  value={locationsDraft}
                  onChange={(e) => setLocationsDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Age Range
                  </label>
                  <input
                    value={ageDraft}
                    onChange={(e) => setAgeDraft(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Daily Budget (₹)
                  </label>
                  <input
                    value={budgetDraft}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Placement
                </label>
                <select
                  value={placementDraft}
                  onChange={(e) => setPlacementDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {placementDraft &&
                  !["Advantage+", "IG Reels", "FB + IG Feed"].includes(placementDraft) ? (
                    <option value={placementDraft}>{placementDraft}</option>
                  ) : null}
                  <option>Advantage+</option>
                  <option>IG Reels</option>
                  <option>FB + IG Feed</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

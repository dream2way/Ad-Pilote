"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Plus, Search, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { DateRangePicker } from "@/components/DateRangePicker";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatExactINR, formatINR } from "@/lib/format";

export default function AdSetsPage() {
  const { filteredAdSets, campaigns, addAdSet } = useAdPilot();
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [placementFilter, setPlacementFilter] = useState("All Placements");

  const [name, setName] = useState("");
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "default-campaign");
  const [audience, setAudience] = useState("");
  const [locations, setLocations] = useState("");
  const [ageRange, setAgeRange] = useState("25-54");
  const [placement, setPlacement] = useState("Advantage+");
  const [optimizationGoal, setOptimizationGoal] = useState("Leads");
  const [dailyBudget, setDailyBudget] = useState("2500");

  const effectiveCampaignId = campaigns.some((c) => c.id === campaignId)
    ? campaignId
    : (campaigns[0]?.id ?? "default-campaign");

  const placementOptions = useMemo(() => {
    const defaults = ["Advantage+", "IG Reels", "FB + IG Feed"];
    const dynamic = filteredAdSets.map((s) => s.placement).filter(Boolean);
    return [...new Set([...defaults, ...dynamic])];
  }, [filteredAdSets]);

  const visibleAdSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredAdSets.filter((set) => {
      if (placementFilter !== "All Placements" && set.placement !== placementFilter) return false;
      if (
        q &&
        !set.name.toLowerCase().includes(q) &&
        !set.campaignName.toLowerCase().includes(q) &&
        !set.clientName.toLowerCase().includes(q) &&
        !set.audience.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filteredAdSets, search, placementFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parent = campaigns.find((c) => c.id === effectiveCampaignId) ?? campaigns[0];
    const parsedBudget = Number(dailyBudget.replace(/[^0-9.]/g, ""));
    addAdSet({
      name: name.trim(),
      campaignId: parent?.id ?? "default-campaign",
      campaignName: parent?.name ?? "Default Campaign",
      clientId: parent?.clientId ?? "default",
      clientName: parent?.clientName ?? "General",
      audience: audience.trim() || "Broad",
      locations: locations.trim() || "All Locations",
      ageRange,
      gender: "All Genders",
      placement,
      optimizationGoal,
      schedule: `Ongoing · Optimization: ${optimizationGoal}`,
      status: "Active",
      dailyBudget:
        Number.isFinite(parsedBudget) && parsedBudget > 0 ? Math.max(500, parsedBudget) : 2500,
    });
    setName("");
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ad Set Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage audience targeting, placements, optimization goals, and budgets across all
            campaigns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker />
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Ad Set</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">All Ad Sets</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compare audience segments, placements, and cost per result.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ad sets..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={placementFilter}
                onChange={(e) => setPlacementFilter(e.target.value)}
                aria-label="Filter by placement"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option>All Placements</option>
                {placementOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Ad Set Name</th>
                <th className="px-3 py-3">Parent Campaign</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Audience</th>
                <th className="px-3 py-3">Placement</th>
                <th className="px-3 py-3">Opt. Goal</th>
                <th className="px-3 py-3">Budget</th>
                <th className="px-3 py-3">Spent</th>
                <th className="px-5 py-3 text-right">Results</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleAdSets.map((set) => {
                const parentCamp = campaigns.find((c) => c.id === set.campaignId);
                const cboBudget =
                  set.dailyBudget <= 0 && parentCamp?.cboEnabled && parentCamp.dailyBudget > 0
                    ? parentCamp.dailyBudget
                    : null;
                return (
                <tr key={set.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/ad-sets/detail?id=${set.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {set.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    <Link
                      href={`/campaigns/detail?id=${set.campaignId}`}
                      className="hover:text-[#1456db] hover:underline"
                    >
                      {set.campaignName}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {set.clientName}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{set.audience}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{set.placement}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                    {set.optimizationGoal}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {cboBudget !== null
                      ? `CBO (${formatINR(cboBudget, Number.isInteger(cboBudget) ? 0 : 2)}/d)`
                      : `${formatINR(set.dailyBudget, Number.isInteger(set.dailyBudget) ? 0 : 2)}/d`}
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatExactINR(set.spent)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {set.resultsLabel}
                  </td>
                </tr>
                );
              })}
              {visibleAdSets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-xs text-slate-500">
                    No ad sets match your search or placement filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleAdSets.length} />
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Create New Ad Set
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ad Set Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Tier-1 Warm Retargeting"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Parent Campaign
                </label>
                <select
                  value={effectiveCampaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.clientName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Audience Segment
                  </label>
                  <input
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Age Range
                  </label>
                  <input
                    value={ageRange}
                    onChange={(e) => setAgeRange(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Locations
                </label>
                <input
                  value={locations}
                  onChange={(e) => setLocations(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Placement
                  </label>
                  <select
                    value={placement}
                    onChange={(e) => setPlacement(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option>Advantage+</option>
                    <option>IG Reels</option>
                    <option>FB + IG Feed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Opt. Goal
                  </label>
                  <select
                    value={optimizationGoal}
                    onChange={(e) => setOptimizationGoal(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option>Leads</option>
                    <option>Sales</option>
                    <option>Conversions</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Daily Budget (₹)
                  </label>
                  <input
                    value={dailyBudget}
                    onChange={(e) => setDailyBudget(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Create Ad Set
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

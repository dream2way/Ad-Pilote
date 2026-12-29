"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, FolderOpen, Plus, Search } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { DateRangePicker } from "@/components/DateRangePicker";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatExactINR, formatIndianNumber } from "@/lib/format";
import type { AdCreative } from "@/lib/types";

export default function AdsManagementPage() {
  const { filteredAds, toggleAdStatus } = useAdPilot();
  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState<"All Formats" | AdCreative["format"]>(
    "All Formats"
  );

  const visibleAds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredAds.filter((ad) => {
      if (formatFilter !== "All Formats" && ad.format !== formatFilter) return false;
      if (
        q &&
        !ad.name.toLowerCase().includes(q) &&
        !ad.adSetName.toLowerCase().includes(q) &&
        !ad.campaignName.toLowerCase().includes(q) &&
        !ad.clientName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filteredAds, search, formatFilter]);

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ads &amp; Creatives Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Inspect individual ad creatives, CTRs, and preview placements across Facebook and
            Instagram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker />
          <Link
            href="/ads/library"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Creative Library</span>
          </Link>
          <Link
            href="/ads/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Advertisement</span>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Active &amp; Paused Advertisements
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Creative-level performance across connected Meta ad accounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ads..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="relative">
              <select
                value={formatFilter}
                onChange={(e) =>
                  setFormatFilter(e.target.value as "All Formats" | AdCreative["format"])
                }
                aria-label="Filter by format"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-700 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All Formats">All Formats</option>
                <option value="Reel Video">Reel Video</option>
                <option value="Carousel">Carousel</option>
                <option value="Single Image">Single Image</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Ad Name</th>
                <th className="px-3 py-3">Ad Set</th>
                <th className="px-3 py-3">Campaign</th>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Format</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Impressions</th>
                <th className="px-3 py-3">Clicks</th>
                <th className="px-3 py-3">CTR</th>
                <th className="px-5 py-3 text-right">Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleAds.map((ad) => (
                <tr key={ad.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold">
                    <Link
                      href={`/ads/detail?id=${ad.id}`}
                      className="text-[#1456db] hover:underline dark:text-blue-400"
                    >
                      {ad.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    <Link
                      href={`/ad-sets/detail?id=${ad.adSetId}`}
                      className="hover:text-[#1456db] hover:underline"
                    >
                      {ad.adSetName}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    <Link
                      href={`/campaigns/detail?id=${ad.campaignId}`}
                      className="hover:text-[#1456db] hover:underline"
                    >
                      {ad.campaignName}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{ad.clientName}</td>
                  <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">{ad.format}</td>
                  <td className="px-3 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleAdStatus(ad.id)}
                      title="Click to toggle Active/Paused"
                      className="cursor-pointer transition hover:opacity-80"
                    >
                      <StatusBadge label={ad.status} />
                    </button>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(ad.impressions)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatIndianNumber(ad.clicks)}
                  </td>
                  <td className="px-3 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {ad.ctr.toFixed(2)}%
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatExactINR(ad.spent)}
                  </td>
                </tr>
              ))}
              {visibleAds.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-8 text-center text-xs text-slate-500">
                    No advertisements match your search or format filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <PaginationBar total={visibleAds.length} />
      </div>
    </div>
  );
}

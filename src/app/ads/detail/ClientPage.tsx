"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  PlayCircle,
  Smartphone,
  UserSquare,
  Wallet,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { calculateCpl, formatExactINR } from "@/lib/format";

export default function AdDetailsPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { ads, updateAd, toggleAdStatus } = useAdPilot();

  const ad = ads.find((a) => a.id === id) ?? ads[0];

  const [editOpen, setEditOpen] = useState(false);
  const [headlineDraft, setHeadlineDraft] = useState(ad?.headline ?? "");
  const [primaryTextDraft, setPrimaryTextDraft] = useState(ad?.primaryText ?? "");
  const [urlDraft, setUrlDraft] = useState(ad?.destinationUrl ?? "");
  const [ctaDraft, setCtaDraft] = useState(ad?.cta ?? "Learn More");

  if (!ad) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No advertisement found.{" "}
        <Link href="/ads" className="font-semibold text-[#1456db] hover:underline">
          Back to Ads
        </Link>
      </div>
    );
  }

  const cpl = calculateCpl(ad.spent, ad.leads);

  const handleSaveCopy = (e: React.FormEvent) => {
    e.preventDefault();
    updateAd(ad.id, {
      headline: headlineDraft.trim() || ad.headline,
      primaryText: primaryTextDraft.trim() || ad.primaryText,
      destinationUrl: urlDraft.trim() || ad.destinationUrl,
      cta: ctaDraft,
    });
    setEditOpen(false);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {ad.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ad Set:{" "}
            <Link
              href={`/ad-sets/detail?id=${ad.adSetId}`}
              className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
            >
              {ad.adSetName}
            </Link>{" "}
            · Campaign:{" "}
            <Link
              href={`/campaigns/detail?id=${ad.campaignId}`}
              className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
            >
              {ad.campaignName}
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/ads/preview?adId=${ad.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Preview Placements</span>
          </Link>
          <Link
            href="/ads"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Ads</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Ad Spend"
          value={formatExactINR(ad.spent)}
          valueColor="blue"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="CTR"
          value={`${ad.ctr.toFixed(2)}%`}
          badge={ad.ctr >= 3 ? "Top 10%" : ad.ctr > 0 ? "Active" : "New"}
          badgeTone="green"
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Leads"
          value={String(ad.leads)}
          badge={cpl > 0 ? `${formatExactINR(cpl)} CPL` : "Pending"}
          badgeTone="green"
          icon={<UserSquare className="h-4 w-4" />}
        />
        <KpiCard
          label="Thumbstop Rate"
          value={`${ad.thumbstopRate.toFixed(1)}%`}
          subtitle={ad.format}
          icon={<PlayCircle className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Creative Copy &amp; Identity
            </h2>
            <StatusBadge label={ad.status} />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setHeadlineDraft(ad.headline);
                setPrimaryTextDraft(ad.primaryText);
                setUrlDraft(ad.destinationUrl);
                setCtaDraft(ad.cta);
                setEditOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit Copy</span>
            </button>
            <button
              type="button"
              onClick={() => toggleAdStatus(ad.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {ad.status === "Active" ? (
                <>
                  <Pause className="h-3 w-3" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  <span>Resume</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Facebook Page &amp; IG</div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {ad.facebookPage} · {ad.instagramHandle}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Headline &amp; CTA</div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {ad.headline} ({ad.cta})
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-slate-500 dark:text-slate-400">Primary Text</div>
            <p className="mt-1 text-slate-700 dark:text-slate-300">{ad.primaryText}</p>
          </div>
          <div className="md:col-span-2">
            <div className="text-slate-500 dark:text-slate-400">Destination URL</div>
            <div className="mt-1 font-mono text-[11px] text-[#1456db] dark:text-blue-400">
              {ad.destinationUrl}
            </div>
          </div>
        </div>
      </div>

      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveCopy}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Edit Creative Copy — {ad.name}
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
                  Primary Text
                </label>
                <textarea
                  rows={3}
                  value={primaryTextDraft}
                  onChange={(e) => setPrimaryTextDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Headline
                  </label>
                  <input
                    value={headlineDraft}
                    onChange={(e) => setHeadlineDraft(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    CTA
                  </label>
                  <select
                    value={ctaDraft}
                    onChange={(e) => setCtaDraft(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {ctaDraft &&
                    ![
                      "Get Quote",
                      "Shop Now",
                      "Learn More",
                      "Sign Up",
                      "Book Now",
                      "Contact Us",
                      "Call Now",
                    ].includes(ctaDraft) ? (
                      <option value={ctaDraft}>{ctaDraft}</option>
                    ) : null}
                    <option>Get Quote</option>
                    <option>Shop Now</option>
                    <option>Learn More</option>
                    <option>Sign Up</option>
                    <option>Book Now</option>
                    <option>Contact Us</option>
                    <option>Call Now</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Destination URL
                </label>
                <input
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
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
                Save Copy
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

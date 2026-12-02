"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, MousePointerClick, PlayCircle, Smartphone, UserSquare, Wallet } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatINR } from "@/lib/format";

export default function AdDetailsPage() {
  const params = useParams<{ id: string }>();
  const { ads } = useAdPilot();

  const ad = ads.find((a) => a.id === params.id) ?? ads[0];
  const cpl = ad.leads > 0 ? Math.round(ad.spent / ad.leads) : 0;

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {ad.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ad Set: {ad.adSetName} · Campaign: {ad.campaignName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/ads/preview"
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
          value={formatINR(ad.spent)}
          valueColor="blue"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="CTR"
          value={`${ad.ctr.toFixed(2)}%`}
          badge="Top 10%"
          badgeTone="green"
          icon={<MousePointerClick className="h-4 w-4" />}
        />
        <KpiCard
          label="Leads"
          value={String(ad.leads)}
          badge={`${formatINR(cpl)} CPL`}
          badgeTone="green"
          icon={<UserSquare className="h-4 w-4" />}
        />
        <KpiCard
          label="Thumbstop Rate"
          value={`${ad.thumbstopRate.toFixed(1)}%`}
          badge="+6.2%"
          badgeTone="green"
          icon={<PlayCircle className="h-4 w-4" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Creative Copy &amp; Identity
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
          <div>
            <div className="text-slate-500">Facebook Page &amp; IG</div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {ad.facebookPage} · {ad.instagramHandle}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Headline &amp; CTA</div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {ad.headline} ({ad.cta})
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-slate-500">Primary Text</div>
            <p className="mt-1 text-slate-700 dark:text-slate-300">{ad.primaryText}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

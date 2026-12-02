"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatINR } from "@/lib/format";

export default function AdSetDetailsPage() {
  const params = useParams<{ id: string }>();
  const { adSets } = useAdPilot();

  const adSet = adSets.find((s) => s.id === params.id) ?? adSets[0];

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {adSet.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Parent Campaign: {adSet.campaignName} · {adSet.clientName}
          </p>
        </div>

        <Link
          href="/ad-sets"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All Ad Sets</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Daily Budget" value={formatINR(adSet.dailyBudget)} />
        <KpiCard label="Amount Spent" value={formatINR(adSet.spent)} valueColor="blue" />
        <KpiCard
          label="Leads"
          value={String(adSet.results)}
          badge={`${formatINR(adSet.cpl)} CPL`}
          badgeTone="green"
        />
        <KpiCard
          label="CTR"
          value={`${adSet.ctr.toFixed(2)}%`}
          badge="+0.41%"
          badgeTone="green"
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
    </div>
  );
}

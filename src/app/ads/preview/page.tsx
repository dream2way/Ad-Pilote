"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Smartphone } from "lucide-react";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";

const PLACEMENTS = [
  { name: "Facebook Feed", subtitle: "SKV Mattress · Facebook Feed" },
  { name: "Instagram Feed", subtitle: "SKV Mattress · Instagram Feed" },
  { name: "Instagram Reels", subtitle: "SKV Mattress · Instagram Reels" },
];

export default function AdvertisementPreviewPage() {
  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Advertisement Preview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Inspect how creatives render across Facebook Feed, Instagram Feed, Instagram Stories, and
            Reels.
          </p>
        </div>

        <Link
          href="/ads"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Ads</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PLACEMENTS.map((p) => (
          <div
            key={p.name}
            className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{p.name}</h2>
              <StatusBadge label="Ready" />
            </div>

            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
              <Smartphone className="h-8 w-8 text-[#1456db]" />
              <div className="mt-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {p.subtitle}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                100-Night Free Home Trial · Orthopedic Memory Foam
              </p>
              <span className="mt-3 rounded-md border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                Get Quote
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

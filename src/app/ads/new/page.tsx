"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Image as ImageIcon } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";

export default function CreateAdvertisementPage() {
  const router = useRouter();
  const { addAd } = useAdPilot();

  const [identity, setIdentity] = useState("SKV Mattress Official / @skvmattress.in");
  const [primaryText, setPrimaryText] = useState(
    "Wake up pain-free with SKV Orthopedic Memory Foam. 100-Night Free Home Trial + Zero-Cost EMI."
  );
  const [headline, setHeadline] = useState("Flat 25% Off · 100-Night Trial");
  const [destinationUrl, setDestinationUrl] = useState("https://skvmattress.in/ortho-trial");
  const [previewMode, setPreviewMode] = useState<"Facebook Feed" | "Instagram Feed">("Facebook Feed");

  const [fbPage, igHandle] = identity.split(" / ");
  const domain = destinationUrl.replace(/^https?:\/\//, "").split("/")[0] || "skvmattress.in";

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addAd({
      name: `${headline.slice(0, 18).replace(/[^a-zA-Z0-9]+/g, "-")}-Ad`,
      adSetId: "adset-1",
      adSetName: "Metro Homeowners 25-54",
      campaignId: "cmp_90124",
      campaignName: "Mattress Lead Generation",
      clientId: "skv-mattress",
      clientName: "SKV Mattress",
      format: "Single Image",
      status: "Active",
      facebookPage: fbPage || "SKV Mattress Official",
      instagramHandle: igHandle || "@skvmattress.in",
      primaryText,
      headline,
      destinationUrl,
      cta: "Get Quote",
    });
    router.push("/ads");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create Advertisement
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Compose primary text, headline, destination URL, and CTA with live Meta placement
            preview.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setPreviewMode((m) => (m === "Facebook Feed" ? "Instagram Feed" : "Facebook Feed"))
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Preview Modes ({previewMode === "Facebook Feed" ? "FB" : "IG"})</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Facebook Page &amp; Instagram Identity
            </label>
            <select
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option>SKV Mattress Official / @skvmattress.in</option>
              <option>ABC Electronics India / @abcelectronics.in</option>
              <option>XYZ Fitness Studio / @xyzfitness.in</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Primary Text
            </label>
            <textarea
              rows={3}
              value={primaryText}
              onChange={(e) => setPrimaryText(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Headline
            </label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Destination URL
            </label>
            <input
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="rounded-lg bg-[#1456db] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              Save Advertisement
            </button>
          </div>
        </form>

        {/* Live Preview Card */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            {previewMode} Preview (Sample)
          </h2>

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-950">
            <div className="flex items-center gap-2.5 p-3.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1456db] text-[10px] font-bold text-white">
                {fbPage.slice(0, 3).toUpperCase()}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {previewMode === "Facebook Feed" ? fbPage : igHandle}
                </div>
                <div className="text-[11px] text-slate-400">Sponsored</div>
              </div>
            </div>

            <p className="px-3.5 pb-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {primaryText}
            </p>

            <div className="flex h-48 items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-900">
              <ImageIcon className="h-10 w-10" />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {headline}
                </div>
                <div className="truncate text-[11px] text-slate-500">{domain}</div>
              </div>
              <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                Get Quote
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

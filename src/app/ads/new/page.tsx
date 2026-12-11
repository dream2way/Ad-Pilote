"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, Image as ImageIcon } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import type { AdCreative } from "@/lib/types";

const PREVIEW_MODES = ["Facebook Feed", "Instagram Feed", "Instagram Reels"] as const;
type PreviewMode = (typeof PREVIEW_MODES)[number];

function CreateAdvertisementForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const assetId = searchParams.get("asset");
  const { addAd, mediaAssets, campaigns, adSets, clients } = useAdPilot();

  const selectedAsset = useMemo(
    () => mediaAssets.find((m) => m.id === assetId),
    [mediaAssets, assetId]
  );

  const matchedClient =
    clients.find((c) => c.id === selectedAsset?.clientId) ?? clients[0];

  const defaultIdentity = matchedClient
    ? `${matchedClient.name} / @${matchedClient.id}`
    : "My Business / @mybusiness";
  const [identityDraft, setIdentityDraft] = useState<string | null>(null);
  const [primaryText, setPrimaryText] = useState("");
  const [headline, setHeadline] = useState("");
  const [destinationUrlDraft, setDestinationUrlDraft] = useState<string | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);

  const identity = identityDraft ?? defaultIdentity;
  const destinationUrl = destinationUrlDraft ?? matchedClient?.website ?? "https://";

  const previewMode: PreviewMode = PREVIEW_MODES[previewIndex];
  const [fbPage, igHandle] = identity.split(" / ");
  const domain =
    destinationUrl.replace(/^https?:\/\//, "").split("/")[0] || "example.com";

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clientCampaign =
      campaigns.find((c) => c.clientId === matchedClient?.id) ?? campaigns[0];
    const clientAdSet =
      adSets.find((s) => s.clientId === matchedClient?.id) ?? adSets[0];

    const format: AdCreative["format"] =
      selectedAsset?.type === "Video"
        ? "Reel Video"
        : selectedAsset?.type === "Carousel"
          ? "Carousel"
          : "Single Image";

    addAd({
      name: `${(headline || "New").slice(0, 18).replace(/[^a-zA-Z0-9]+/g, "-")}-Ad`,
      adSetId: clientAdSet?.id ?? "default-adset",
      adSetName: clientAdSet?.name ?? "Default Ad Set",
      campaignId: clientCampaign?.id ?? "default-campaign",
      campaignName: clientCampaign?.name ?? "Default Campaign",
      clientId: matchedClient?.id ?? "default",
      clientName: matchedClient?.name ?? "General",
      format,
      status: "Active",
      facebookPage: fbPage || "Facebook Page",
      instagramHandle: igHandle || "@instagram",
      primaryText: primaryText.trim() || "Ad primary copy",
      headline: headline.trim() || "Ad headline",
      destinationUrl,
      cta: "Learn More",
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
          onClick={() => setPreviewIndex((i) => (i + 1) % PREVIEW_MODES.length)}
          title={`Current: ${previewMode} (click to switch)`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Preview Modes</span>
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
            <input
              value={identity}
              onChange={(e) => setIdentityDraft(e.target.value)}
              placeholder="Page Name / @instagram_handle"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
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
              onChange={(e) => setDestinationUrlDraft(e.target.value)}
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
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {previewMode} Preview
            </h2>
            {selectedAsset ? (
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1456db] dark:bg-blue-950/60 dark:text-blue-300">
                Asset: {selectedAsset.filename}
              </span>
            ) : null}
          </div>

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

            <div className="flex h-48 flex-col items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-900">
              <ImageIcon className="h-10 w-10" />
              {selectedAsset ? (
                <span className="mt-2 text-[11px] font-medium text-slate-500">
                  {selectedAsset.metaInfo}
                </span>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {headline}
                </div>
                <div className="truncate text-[11px] text-slate-500">{domain}</div>
              </div>
              <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                Learn More
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CreateAdvertisementPage() {
  return (
    <Suspense fallback={null}>
      <CreateAdvertisementForm />
    </Suspense>
  );
}

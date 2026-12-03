"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, Image as ImageIcon } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import type { AdCreative } from "@/lib/types";

const IDENTITY_OPTIONS = [
  {
    label: "SKV Mattress Official / @skvmattress.in",
    clientId: "skv-mattress",
    clientName: "SKV Mattress",
    defaultText:
      "Wake up pain-free with SKV Orthopedic Memory Foam. 100-Night Free Home Trial + Zero-Cost EMI.",
    defaultHeadline: "Flat 25% Off · 100-Night Trial",
    defaultUrl: "https://skvmattress.in/ortho-trial",
    defaultCta: "Get Quote",
  },
  {
    label: "ABC Electronics India / @abcelectronics.in",
    clientId: "abc-electronics",
    clientName: "ABC Electronics",
    defaultText:
      "Beat the heat with Inverter ACs starting ₹28,990. Instant installation + up to ₹6,000 bank cashback.",
    defaultHeadline: "Summer Cooling Sale · Up to 40% Off",
    defaultUrl: "https://abcelectronics.in/summer-sale",
    defaultCta: "Shop Now",
  },
  {
    label: "XYZ Fitness Studio / @xyzfitness.in",
    clientId: "xyz-fitness",
    clientName: "XYZ Fitness",
    defaultText:
      "7-Day Free Trial Pass for Strength & HIIT Coaching. Personal trainers + flexible morning batches.",
    defaultHeadline: "Claim Your 7-Day Free Studio Pass",
    defaultUrl: "https://xyzfitness.in/free-trial",
    defaultCta: "Sign Up",
  },
];

const PREVIEW_MODES = ["Facebook Feed", "Instagram Feed", "Instagram Reels"] as const;
type PreviewMode = (typeof PREVIEW_MODES)[number];

function CreateAdvertisementForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const assetId = searchParams.get("asset");
  const { addAd, mediaAssets, campaigns, adSets } = useAdPilot();

  const selectedAsset = useMemo(
    () => mediaAssets.find((m) => m.id === assetId),
    [mediaAssets, assetId]
  );

  const initialIdentity =
    IDENTITY_OPTIONS.find((opt) => opt.clientId === selectedAsset?.clientId) ?? IDENTITY_OPTIONS[0];

  const [identity, setIdentity] = useState(initialIdentity.label);
  const [primaryText, setPrimaryText] = useState(initialIdentity.defaultText);
  const [headline, setHeadline] = useState(initialIdentity.defaultHeadline);
  const [destinationUrl, setDestinationUrl] = useState(initialIdentity.defaultUrl);
  const [previewIndex, setPreviewIndex] = useState(0);

  const previewMode: PreviewMode = PREVIEW_MODES[previewIndex];
  const matchedIdentity =
    IDENTITY_OPTIONS.find((opt) => opt.label === identity) ?? IDENTITY_OPTIONS[0];
  const [fbPage, igHandle] = identity.split(" / ");
  const domain =
    destinationUrl.replace(/^https?:\/\//, "").split("/")[0] || "skvmattress.in";

  const handleIdentityChange = (nextLabel: string) => {
    setIdentity(nextLabel);
    const nextOpt = IDENTITY_OPTIONS.find((opt) => opt.label === nextLabel);
    if (nextOpt) {
      setPrimaryText(nextOpt.defaultText);
      setHeadline(nextOpt.defaultHeadline);
      setDestinationUrl(nextOpt.defaultUrl);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clientCampaign =
      campaigns.find((c) => c.clientId === matchedIdentity.clientId) ?? campaigns[0];
    const clientAdSet =
      adSets.find((s) => s.clientId === matchedIdentity.clientId) ?? adSets[0];

    const format: AdCreative["format"] =
      selectedAsset?.type === "Video"
        ? "Reel Video"
        : selectedAsset?.type === "Carousel"
          ? "Carousel"
          : "Single Image";

    addAd({
      name: `${headline.slice(0, 18).replace(/[^a-zA-Z0-9]+/g, "-")}-Ad`,
      adSetId: clientAdSet.id,
      adSetName: clientAdSet.name,
      campaignId: clientCampaign.id,
      campaignName: clientCampaign.name,
      clientId: matchedIdentity.clientId,
      clientName: matchedIdentity.clientName,
      format,
      status: "Active",
      facebookPage: fbPage || matchedIdentity.label.split(" / ")[0],
      instagramHandle: igHandle || "@skvmattress.in",
      primaryText,
      headline,
      destinationUrl,
      cta: matchedIdentity.defaultCta,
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
            <select
              value={identity}
              onChange={(e) => handleIdentityChange(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {IDENTITY_OPTIONS.map((opt) => (
                <option key={opt.clientId} value={opt.label}>
                  {opt.label}
                </option>
              ))}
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
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {previewMode} Preview (Sample)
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
                {matchedIdentity.defaultCta}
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

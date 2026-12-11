"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Image as ImageIcon, Upload, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { MediaAsset } from "@/lib/types";

export default function CreativeLibraryPage() {
  const { filteredMediaAssets, clients, addMediaAsset } = useAdPilot();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<MediaAsset | null>(null);

  const [filename, setFilename] = useState("");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "default");
  const [assetType, setAssetType] = useState<MediaAsset["type"]>("Video");
  const [specLabel, setSpecLabel] = useState("15s");

  const effectiveClientId = clients.some((c) => c.id === clientId)
    ? clientId
    : (clients[0]?.id ?? "default");

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!filename.trim()) return;
    const client = clients.find((c) => c.id === effectiveClientId) ?? clients[0];
    const resolvedClientId = client?.id ?? "default";
    const resolvedClientName = client?.name ?? "General";
    const cleanSpec = specLabel.trim() || (assetType === "Video" ? "15s" : "1080×1080");
    addMediaAsset({
      filename: filename.trim(),
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      type: assetType,
      metaInfo: `${resolvedClientName} · ${assetType} · ${cleanSpec}`,
      ctr: 0,
      size: assetType === "Video" ? "12.8 MB" : "3.1 MB",
    });
    setFilename("");
    setUploadOpen(false);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Creative Library
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Browse image, video, and carousel assets organized by client and campaign.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Upload New Asset</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filteredMediaAssets.map((asset) => (
          <div
            key={asset.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex h-36 items-center justify-center rounded-lg bg-slate-50 text-[#1456db] dark:bg-slate-800/70 dark:text-blue-400">
                <ImageIcon className="h-9 w-9" />
              </div>
              <div className="mt-3 truncate text-xs font-semibold text-slate-900 dark:text-white">
                {asset.filename}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {asset.metaInfo}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between pt-2">
              <StatusBadge label={`${asset.ctr.toFixed(2)}% CTR`} variant="green" />
              <button
                type="button"
                onClick={() => setPreviewItem(asset)}
                className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
              >
                Preview
              </button>
            </div>
          </div>
        ))}
        {filteredMediaAssets.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-200/90 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            No creative assets found for the selected client.
          </div>
        ) : null}
      </div>

      {uploadOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleUpload}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Upload New Creative Asset
              </h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Asset Filename *
                </label>
                <input
                  required
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="e.g., Brand_Launch_Reel.mp4"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Client
                  </label>
                  <select
                    value={effectiveClientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Format
                  </label>
                  <select
                    value={assetType}
                    onChange={(e) => {
                      const nextType = e.target.value as MediaAsset["type"];
                      setAssetType(nextType);
                      setSpecLabel(
                        nextType === "Video" ? "15s" : nextType === "Carousel" ? "4 cards" : "1080×1080"
                      );
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="Video">Video</option>
                    <option value="Image">Image</option>
                    <option value="Carousel">Carousel</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Spec
                  </label>
                  <input
                    value={specLabel}
                    onChange={(e) => setSpecLabel(e.target.value)}
                    placeholder="15s"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Upload Asset
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {previewItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {previewItem.filename}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex h-52 flex-col items-center justify-center rounded-xl bg-slate-100 text-[#1456db] dark:bg-slate-800">
              <ImageIcon className="h-12 w-12" />
              <span className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                {previewItem.metaInfo}
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-2.5">
                <span>Size: {previewItem.size}</span>
                <StatusBadge label={`${previewItem.ctr.toFixed(2)}% CTR`} variant="green" />
              </div>
              <Link
                href={`/ads/new?asset=${previewItem.id}`}
                onClick={() => setPreviewItem(null)}
                className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
              >
                Use in Create Ad →
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Clapperboard,
  Folder,
  Image as ImageIcon,
  Megaphone,
  Server,
  Upload,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import type { MediaAsset } from "@/lib/types";

function parseSizeToGB(sizeStr: string): number {
  const num = parseFloat(sizeStr);
  if (Number.isNaN(num)) return 0;
  if (sizeStr.toLowerCase().includes("gb")) return num;
  return num / 1024;
}

export default function MediaLibraryPage() {
  const { filteredMediaAssets, mediaAssets, clients, selectedClientId, addMediaAsset } =
    useAdPilot();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [filename, setFilename] = useState("");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "skv-mattress");
  const [assetType, setAssetType] = useState<MediaAsset["type"]>("Video");
  const [dimensions, setDimensions] = useState("1080×1920");
  const [version, setVersion] = useState("1");

  const stats = useMemo(() => {
    const isAllClients = selectedClientId === "all";
    const totalAssets = isAllClients
      ? Math.max(0, 180 + filteredMediaAssets.length)
      : filteredMediaAssets.length;

    const baselineMB = 40; // sum of the 4 initial seed assets (~40 MB)
    const currentMB = filteredMediaAssets.reduce(
      (sum, a) => sum + parseSizeToGB(a.size) * 1024,
      0
    );
    const usedGB = isAllClients
      ? Math.max(0, 4.2 + (currentMB - baselineMB) / 1024)
      : currentMB / 1024;
    const pct = Math.min(100, (usedGB / 25) * 100);

    const activeSum = filteredMediaAssets.reduce(
      (sum, a) => sum + (a.activeAdsCount ?? 2),
      0
    );
    const activeInAds = isAllClients ? Math.max(0, 34 + activeSum) : activeSum;

    const uniqueFolders = new Set(filteredMediaAssets.map((a) => a.clientId)).size;
    const clientFolders = isAllClients ? Math.max(4, clients.length) : uniqueFolders;

    return {
      totalAssets,
      usedLabel: `${usedGB.toFixed(1)} GB / 25 GB`,
      usedPct: `${pct.toFixed(1)}%`,
      activeInAds,
      clientFolders,
    };
  }, [filteredMediaAssets, clients.length, selectedClientId]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!filename.trim()) return;
    const client = clients.find((c) => c.id === clientId) ?? clients[0];
    const cleanDimensions =
      dimensions.trim() || (assetType === "Video" ? "1080×1920" : "1080×1080");
    const parsedVersion = Math.max(1, parseInt(version, 10) || 1);
    const size = assetType === "Video" ? "14.2 MB" : assetType === "Carousel" ? "4.8 MB" : "2.4 MB";

    addMediaAsset({
      filename: filename.trim(),
      clientId: client.id,
      clientName: client.name,
      type: assetType,
      metaInfo: `${client.name} · ${assetType} · ${cleanDimensions}`,
      ctr: 3.12,
      size,
      dimensions: cleanDimensions,
      version: parsedVersion,
      activeAdsCount: 2,
      usedInAdName: "New-Creative-Ad",
      campaignName: "Active Lead Campaign",
      cpl: 240,
      performanceLabel: "New",
    });

    setFilename("");
    setVersion("1");
    setUploadOpen(false);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Media Library
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Centralized creative asset storage organized by client folders with version tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Upload Media</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Assets"
          value={String(stats.totalAssets)}
          icon={<ImageIcon className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Storage Used"
          value={stats.usedLabel}
          valueColor="blue"
          badge={stats.usedPct}
          badgeTone="green"
          icon={<Server className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Active in Ads"
          value={String(stats.activeInAds)}
          icon={<Megaphone className="h-3.5 w-3.5" />}
        />
        <KpiCard
          label="Client Folders"
          value={String(stats.clientFolders)}
          icon={<Folder className="h-3.5 w-3.5" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filteredMediaAssets.map((asset) => (
          <Link
            key={asset.id}
            href={`/media-library/${asset.id}`}
            className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <div>
              <div className="flex h-36 items-center justify-center rounded-lg bg-slate-50 text-[#1456db] transition group-hover:bg-blue-50/70 dark:bg-slate-800/70 dark:text-blue-400 dark:group-hover:bg-slate-800">
                <Clapperboard className="h-8 w-8" />
              </div>
              <div className="mt-3 truncate text-xs font-semibold text-slate-900 dark:text-white">
                {asset.filename}
              </div>
              <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                Used in {asset.activeAdsCount ?? 2} active ads
              </div>
            </div>
          </Link>
        ))}

        {filteredMediaAssets.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-200/90 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            {mediaAssets.length === 0
              ? "No media assets in library. Click Upload Media to add your first asset."
              : "No media assets found for the selected client."}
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
                Upload Media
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
                  placeholder="e.g., SKV_Winter_Comfort_Reel.mp4"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Client Folder
                  </label>
                  <select
                    value={clientId}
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
                      setDimensions(nextType === "Video" ? "1080×1920" : "1080×1080");
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="Video">Video</option>
                    <option value="Image">Image</option>
                    <option value="Carousel">Carousel</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Dimensions
                  </label>
                  <input
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="1080×1920"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Version
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Upload Media
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

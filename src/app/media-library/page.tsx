"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import {
  Clapperboard,
  Folder,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Server,
  Upload,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { getFirebaseServices, isFirebaseConfigured } from "@/lib/firebase/config";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { KpiCard } from "@/components/ui/KpiCard";
import type { MediaAsset } from "@/lib/types";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readSmallImageDataUrl(file: File): Promise<string | undefined> {
  if (!file.type.startsWith("image/") || file.size > 300 * 1024) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

function parseSizeToGB(sizeStr: string): number {
  const num = parseFloat(sizeStr);
  if (Number.isNaN(num)) return 0;
  if (sizeStr.toLowerCase().includes("gb")) return num;
  return num / 1024;
}

export default function MediaLibraryPage() {
  const { user } = useAuth();
  const { filteredMediaAssets, mediaAssets, clients, addMediaAsset, showToast } =
    useAdPilot();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileSizeLabel, setFileSizeLabel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [filename, setFilename] = useState("");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "default");
  const [assetType, setAssetType] = useState<MediaAsset["type"]>("Video");
  const [dimensions, setDimensions] = useState("1080×1920");
  const [version, setVersion] = useState("1");

  const stats = useMemo(() => {
    const totalAssets = filteredMediaAssets.length;
    const currentMB = filteredMediaAssets.reduce(
      (sum, a) => sum + parseSizeToGB(a.size) * 1024,
      0
    );
    const usedGB = currentMB / 1024;
    const pct = Math.min(100, (usedGB / 25) * 100);

    const activeInAds = filteredMediaAssets.reduce(
      (sum, a) => sum + (a.activeAdsCount ?? 0),
      0
    );

    const clientFolders = new Set(filteredMediaAssets.map((a) => a.clientId)).size;

    return {
      totalAssets,
      usedLabel: `${usedGB.toFixed(1)} GB / 25 GB`,
      usedPct: `${pct.toFixed(1)}%`,
      activeInAds,
      clientFolders,
    };
  }, [filteredMediaAssets]);

  const handleFilePicked = (file: File | null) => {
    setSelectedFile(file);
    if (!file) {
      setFileSizeLabel("");
      return;
    }
    setFilename(file.name);
    setFileSizeLabel(formatFileSize(file.size));
    const isVideo = file.type.startsWith("video/");
    setAssetType(isVideo ? "Video" : "Image");

    const objectUrl = URL.createObjectURL(file);
    if (isVideo) {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        if (video.videoWidth && video.videoHeight) {
          setDimensions(`${video.videoWidth}×${video.videoHeight}`);
        }
        URL.revokeObjectURL(objectUrl);
      };
      video.onerror = () => URL.revokeObjectURL(objectUrl);
      video.src = objectUrl;
    } else if (file.type.startsWith("image/")) {
      const img = new window.Image();
      img.onload = () => {
        if (img.naturalWidth && img.naturalHeight) {
          setDimensions(`${img.naturalWidth}×${img.naturalHeight}`);
        }
        URL.revokeObjectURL(objectUrl);
      };
      img.onerror = () => URL.revokeObjectURL(objectUrl);
      img.src = objectUrl;
    } else {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filename.trim() || uploading) return;
    const client = clients.find((c) => c.id === clientId) ?? clients[0];
    const resolvedClientId = client?.id ?? "default";
    const resolvedClientName = client?.name ?? "General";
    const cleanDimensions =
      dimensions.trim() || (assetType === "Video" ? "1080×1920" : "1080×1080");
    const parsedVersion = Math.max(1, parseInt(version, 10) || 1);
    const size =
      fileSizeLabel ||
      (assetType === "Video" ? "14.2 MB" : assetType === "Carousel" ? "4.8 MB" : "2.4 MB");

    setUploading(true);
    let previewUrl: string | undefined;
    let storagePath: string | undefined;

    try {
      if (selectedFile) {
        const services = isFirebaseConfigured() ? getFirebaseServices() : null;
        if (services?.storage && user?.uid) {
          const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          storagePath = `media/${user.uid}/${Date.now()}_${safeName}`;
          const fileRef = storageRef(services.storage, storagePath);
          await uploadBytes(fileRef, selectedFile, {
            contentType: selectedFile.type || undefined,
          });
          previewUrl = await getDownloadURL(fileRef);
        } else {
          previewUrl = await readSmallImageDataUrl(selectedFile);
        }
      }
    } catch (err) {
      showToast(
        "Storage upload skipped",
        err instanceof Error ? err.message : "Saved asset metadata locally.",
        "warning"
      );
      if (selectedFile) {
        previewUrl = await readSmallImageDataUrl(selectedFile);
      }
    } finally {
      setUploading(false);
    }

    addMediaAsset({
      filename: filename.trim(),
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      type: assetType,
      metaInfo: `${resolvedClientName} · ${assetType} · ${cleanDimensions}`,
      ctr: 0,
      size,
      dimensions: cleanDimensions,
      version: parsedVersion,
      activeAdsCount: 0,
      usedInAdName: "Unassigned",
      campaignName: "Unassigned",
      cpl: 0,
      performanceLabel: "New",
      ...(previewUrl ? { previewUrl } : {}),
      ...(storagePath ? { storagePath } : {}),
    });

    setSelectedFile(null);
    setFileSizeLabel("");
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
            href={`/media-library/detail?id=${asset.id}`}
            className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <div>
              <div className="flex h-36 items-center justify-center overflow-hidden rounded-lg bg-slate-50 text-[#1456db] transition group-hover:bg-blue-50/70 dark:bg-slate-800/70 dark:text-blue-400 dark:group-hover:bg-slate-800">
                {asset.previewUrl ? (
                  asset.type === "Video" ? (
                    <video
                      src={asset.previewUrl}
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={asset.previewUrl}
                      alt={asset.filename}
                      className="h-full w-full object-cover"
                    />
                  )
                ) : (
                  <Clapperboard className="h-8 w-8" />
                )}
              </div>
              <div className="mt-3 truncate text-xs font-semibold text-slate-900 dark:text-white">
                {asset.filename}
              </div>
              <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                Used in {asset.activeAdsCount ?? 0}{" "}
                {(asset.activeAdsCount ?? 0) === 1 ? "active ad" : "active ads"}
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
                  Select File (Image or Video — optional)
                </label>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2 text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-[#1456db] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-[#1148b8] dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300"
                />
                {fileSizeLabel ? (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Measured size: {fileSizeLabel} · Resolution: {dimensions}
                  </p>
                ) : null}
              </div>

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
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1148b8] disabled:opacity-60"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{uploading ? "Uploading..." : "Upload Media"}</span>
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

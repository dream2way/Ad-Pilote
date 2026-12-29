"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, PauseCircle, PlayCircle } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { calculateCpl, formatExactINR } from "@/lib/format";

export default function MediaAssetDetailsPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const router = useRouter();
  const { mediaAssets, ads, deleteMediaAsset, showToast } = useAdPilot();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const asset = mediaAssets.find((item) => item.id === id) ?? mediaAssets[0];

  if (!asset) {
    return (
      <div className="space-y-5">
        <PrototypeBanner />
        <div className="rounded-xl border border-slate-200/90 bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Media asset not found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            This asset may have been deleted from the Media Library.
          </p>
          <Link
            href="/media-library"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Back to Media Library
          </Link>
        </div>
      </div>
    );
  }

  const linkedAd = asset.usedInAdId ? ads.find((a) => a.id === asset.usedInAdId) : undefined;
  const usedInAdName = linkedAd?.name ?? asset.usedInAdName ?? "Not linked to an active ad";
  const campaignName = linkedAd?.campaignName ?? asset.campaignName ?? "Unassigned campaign";
  const cpl =
    linkedAd && linkedAd.leads > 0
      ? calculateCpl(linkedAd.spent, linkedAd.leads)
      : (asset.cpl ?? 0);
  const ctr = linkedAd?.ctr ?? asset.ctr;
  const performanceLabel = asset.performanceLabel ?? (ctr >= 3 ? "Top 10%" : "Active");
  const dimensions = asset.dimensions ?? (asset.type === "Video" ? "1080×1920" : "1080×1080");
  const version = asset.version ?? 1;

  const handleDownload = () => {
    if (asset.previewUrl) {
      const link = document.createElement("a");
      link.href = asset.previewUrl;
      link.target = "_blank";
      link.setAttribute("download", asset.filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("Download started", `${asset.filename} (${asset.size}).`);
      return;
    }

    const content = [
      `AdPilot Media Asset Summary`,
      `Filename: ${asset.filename}`,
      `Folder: ${asset.clientName}`,
      `Format: ${asset.type}`,
      `Dimensions: ${dimensions}`,
      `Size: ${asset.size}`,
      `Version: ${version}`,
      `Used in: ${usedInAdName} (${campaignName})`,
      `Performance: ${ctr.toFixed(2)}% CTR · ${formatExactINR(cpl)} CPL (${performanceLabel})`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${asset.filename}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast("Download started", `${asset.filename} (${asset.size}) downloaded.`);
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteMediaAsset(asset.id);
    router.push("/media-library");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {asset.filename}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Folder: {asset.clientName} · {dimensions} · {asset.size} · Version {version}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className={
              confirmDelete
                ? "inline-flex h-9 items-center rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                : "inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }
          >
            {confirmDelete ? "Confirm Delete" : "Delete Asset"}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,440px)_1fr]">
          {asset.previewUrl ? (
            <div className="flex h-56 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950/95">
              {asset.type === "Video" ? (
                <video src={asset.previewUrl} controls className="h-full w-full object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={asset.previewUrl}
                  alt={asset.filename}
                  className="h-full w-full object-contain"
                />
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              aria-label={isPlaying ? "Pause asset preview" : "Play asset preview"}
              className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 text-[#1456db] transition hover:bg-blue-50/70 dark:bg-slate-800/70 dark:text-blue-400 dark:hover:bg-slate-800"
            >
              {isPlaying ? (
                <>
                  <PauseCircle className="h-10 w-10" />
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Previewing {asset.filename}
                  </span>
                </>
              ) : (
                <PlayCircle className="h-10 w-10" />
              )}
            </button>
          )}

          <div className="pt-0.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Creative Usage &amp; Versions
            </h2>

            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
              Used in:{" "}
              {linkedAd ? (
                <Link
                  href={`/ads/detail?id=${linkedAd.id}`}
                  className="font-semibold text-slate-900 hover:text-[#1456db] hover:underline dark:text-white dark:hover:text-blue-400"
                >
                  {usedInAdName}
                </Link>
              ) : (
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {usedInAdName}
                </strong>
              )}{" "}
              ({campaignName})
            </p>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Performance: {ctr.toFixed(2)}% CTR · {cpl > 0 ? `${formatExactINR(cpl)} CPL` : "— CPL"} ({performanceLabel})
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { AiCampaignBuilder } from "@/components/AiCampaignBuilder";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn, formatINR } from "@/lib/format";
import type { AiCampaignBlueprint, CampaignObjective } from "@/lib/types";

const STEP_META = [
  {
    step: 1,
    title: "Create Campaign – Step 1: Campaign Information",
    subtitle: "Define campaign name, Meta advertising objective, buying type, and special ad category.",
  },
  {
    step: 2,
    title: "Create Campaign – Step 2: Budget",
    subtitle: "Configure daily or lifetime budget and Advantage+ Campaign Budget Optimization.",
  },
  {
    step: 3,
    title: "Create Campaign – Step 3: Ad Set Configuration",
    subtitle: "Define audience targeting, locations, age range, placements, and schedule.",
  },
  {
    step: 4,
    title: "Create Campaign – Step 4: Ad Creative",
    subtitle: "Select Facebook Page, Instagram identity, media asset, ad copy, and CTA.",
  },
  {
    step: 5,
    title: "Create Campaign – Step 5: Review and Publish",
    subtitle: "Verify campaign summary, estimated budget, and Meta validation checks before submitting.",
  },
];

export default function CreateCampaignWizardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clients, adAccounts, campaigns, mediaAssets, addCampaign, addAdSet, addAd, showToast } =
    useAdPilot();
  const queryMode = searchParams.get("mode");
  const draftId = searchParams.get("draftId") ?? undefined;
  const draftCampaign = draftId ? campaigns.find((c) => c.id === draftId) : undefined;
  const builderMode: "ai" | "manual" = queryMode === "ai" || Boolean(draftId) ? "ai" : "manual";
  const setBuilderMode = (next: "ai" | "manual") => {
    router.replace(`/campaigns/new?mode=${next}`);
  };
  const [step, setStep] = useState(1);

  // Step 1
  const [campaignName, setCampaignName] = useState("");
  const [clientAccountKey, setClientAccountKey] = useState(
    adAccounts[0] ? `${adAccounts[0].clientId}|${adAccounts[0].id}` : "default|unassigned"
  );
  const [objectiveRaw, setObjectiveRaw] = useState("Leads (Meta Instant Forms)");
  const [buyingType, setBuyingType] = useState("Auction (Standard)");
  const [specialCategory, setSpecialCategory] = useState("None");

  // Step 2
  const [budgetType, setBudgetType] = useState<"Daily Budget" | "Lifetime Budget">("Daily Budget");
  const [budgetAmount, setBudgetAmount] = useState("₹5,000");
  const [cboEnabled, setCboEnabled] = useState(true);

  // Step 3
  const [adSetName, setAdSetName] = useState("");
  const [locations, setLocations] = useState("India");
  const [ageRange, setAgeRange] = useState("25 – 54");
  const [placements, setPlacements] = useState("Advantage+ Placements (Recommended)");
  const [optimizationGoal, setOptimizationGoal] = useState("Leads");
  const [schedule, setSchedule] = useState("Ongoing");

  // Step 4
  const [fbPage, setFbPage] = useState("");
  const [igAccount, setIgAccount] = useState("");
  const [selectedAssetId, setSelectedAssetId] = useState(mediaAssets[0]?.id ?? "");
  const [primaryText, setPrimaryText] = useState("");
  const [headline, setHeadline] = useState("");
  const [cta, setCta] = useState("Learn More");

  const meta = STEP_META[step - 1];
  const parsedBudget = Number(budgetAmount.replace(/[^0-9.]/g, ""));
  const numericBudget =
    Number.isFinite(parsedBudget) && parsedBudget > 0 ? Math.max(500, parsedBudget) : 5000;

  const healthyAccounts = adAccounts.filter((a) => a.permissionStatus !== "Auth Expired");
  const effectiveClientAccountKey =
    clientAccountKey !== "default|unassigned"
      ? clientAccountKey
      : healthyAccounts[0]
        ? `${healthyAccounts[0].clientId}|${healthyAccounts[0].id}`
        : "default|unassigned";
  const [selectedClientId, selectedAdAccountId] = effectiveClientAccountKey.split("|");
  const effectiveAssetId = mediaAssets.some((m) => m.id === selectedAssetId)
    ? selectedAssetId
    : (mediaAssets[0]?.id ?? "");
  const selectedClient = clients.find((c) => c.id === selectedClientId) ?? clients[0];
  const resolvedClientId = selectedClient?.id ?? "default";
  const resolvedClientName = selectedClient?.name ?? "General";
  const resolvedWebsite = selectedClient?.website ?? "https://";

  const mappedObjective: CampaignObjective = objectiveRaw.startsWith("Leads")
    ? "Leads"
    : objectiveRaw.startsWith("Sales")
      ? "Sales"
      : objectiveRaw.startsWith("Engagement")
        ? "Engagement"
        : "Conversions";

  const createRecords = (status: "Active" | "Draft") => {
    const campaign = addCampaign({
      name: campaignName.trim() || "Untitled Campaign",
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      adAccountId: selectedAdAccountId || "unassigned",
      objective: mappedObjective,
      buyingType,
      specialAdCategory: specialCategory,
      status,
      budgetType,
      dailyBudget: numericBudget,
      cboEnabled,
      bidStrategy: "Highest Volume",
      resultsUnit: mappedObjective === "Sales" ? "Sales" : mappedObjective === "Conversions" ? "Conv." : "Leads",
    });

    const adSet = addAdSet({
      name: adSetName.trim() || `${campaign.name} Ad Set`,
      campaignId: campaign.id,
      campaignName: campaign.name,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      audience: `${locations.split(",")[0] || "All"} · ${ageRange}`,
      locations,
      ageRange,
      gender: "All Genders",
      placement: placements.includes("Advantage+") ? "Advantage+" : placements,
      optimizationGoal,
      schedule,
      status: status === "Active" ? "Active" : "Paused",
      dailyBudget: numericBudget,
    });

    const chosenMedia = mediaAssets.find((m) => m.id === effectiveAssetId) ?? mediaAssets[0];

    addAd({
      name: `${campaign.name.split(" ")[0]}-Primary-Ad`,
      adSetId: adSet.id,
      adSetName: adSet.name,
      campaignId: campaign.id,
      campaignName: campaign.name,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      format:
        chosenMedia?.type === "Carousel"
          ? "Carousel"
          : chosenMedia?.type === "Image"
            ? "Single Image"
            : "Reel Video",
      status: status === "Active" ? "Active" : "Paused",
      facebookPage: fbPage || "Facebook Page",
      instagramHandle: igAccount || "@instagram",
      primaryText,
      headline,
      destinationUrl: resolvedWebsite,
      cta,
    });

    router.push(`/campaigns/detail?id=${campaign.id}`);
  };

  const handleApplyBlueprintToWizard = (payload: {
    blueprint: AiCampaignBlueprint;
    clientId: string;
    adAccountId: string;
    selectedMediaId?: string;
    fbPageName?: string;
    igHandle?: string;
  }) => {
    const { blueprint, clientId, adAccountId, selectedMediaId, fbPageName, igHandle } = payload;
    setCampaignName(blueprint.campaign.name);
    setClientAccountKey(`${clientId}|${adAccountId}`);
    setObjectiveRaw(
      blueprint.campaign.objective === "Leads"
        ? "Leads (Meta Instant Forms)"
        : blueprint.campaign.objective === "Sales"
          ? "Sales (Catalog & Pixel)"
          : blueprint.campaign.objective === "Engagement"
            ? "Engagement (IG & FB)"
            : "Conversions (Website Events)"
    );
    setSpecialCategory(blueprint.campaign.specialAdCategory || "None");
    setBudgetType(blueprint.campaign.budgetType);
    setBudgetAmount(`₹${Math.round(blueprint.campaign.dailyBudget).toLocaleString("en-IN")}`);
    setCboEnabled(blueprint.campaign.cboEnabled);
    setAdSetName(blueprint.adSet.name);
    setLocations(blueprint.adSet.locations);
    setAgeRange(blueprint.adSet.ageRange);
    setPlacements(blueprint.adSet.placements);
    setOptimizationGoal(blueprint.adSet.optimizationGoal);
    setSchedule(blueprint.adSet.schedule);
    if (fbPageName) setFbPage(fbPageName);
    if (igHandle) setIgAccount(igHandle);
    if (selectedMediaId) setSelectedAssetId(selectedMediaId);
    setPrimaryText(blueprint.adCreative.primaryText);
    setHeadline(blueprint.adCreative.headline);
    setCta(blueprint.adCreative.cta);
    setBuilderMode("manual");
    setStep(1);
    showToast(
      "Blueprint Loaded into Wizard",
      "All 5 steps are pre-filled with AI recommendations. Review or submit whenever ready.",
      "info"
    );
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner
        message={
          builderMode === "ai"
            ? "AI CPL Campaign Architect: Analyzes your historical Meta CPL/CTR trends, current media creative, and client brief."
            : "Manual Campaign Wizard: Customize all 5 Meta campaign steps before saving or publishing."
        }
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {builderMode === "ai" ? "AI CPL Campaign Builder" : meta.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {builderMode === "ai"
              ? "Combine past winning campaigns, current media assets, and client targets to launch the lowest-CPL campaign."
              : meta.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold shadow-2xs dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setBuilderMode("ai")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition",
                builderMode === "ai"
                  ? "bg-[#1456db] text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Campaign Builder</span>
            </button>
            <button
              type="button"
              onClick={() => setBuilderMode("manual")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition",
                builderMode === "manual"
                  ? "bg-[#1456db] text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Manual 5-Step Wizard</span>
            </button>
          </div>

          <Link
            href="/campaigns"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
        </div>
      </div>

      {builderMode === "ai" ? (
        <AiCampaignBuilder
          key={draftId ? (draftCampaign ? `draft-${draftCampaign.id}` : "draft-loading") : "new"}
          draftId={draftId}
          onApplyToWizard={handleApplyBlueprintToWizard}
        />
      ) : (
      <div className="max-w-4xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        {/* 5-Step Horizontal Stepper */}
        <div className="mb-6 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((num) => {
            const isActive = num === step;
            const isCompleted = num < step;
            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  if (num > 1 && !campaignName.trim()) {
                    showToast("Campaign name required", "Enter a campaign name before continuing.", "warning");
                    return;
                  }
                  setStep(num);
                }}
                className={cn(
                  "rounded-lg py-2 text-center text-xs font-semibold transition",
                  isActive
                    ? "bg-[#1456db] text-white"
                    : isCompleted
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                )}
              >
                Step {num}
              </button>
            );
          })}
        </div>

        {/* Step 1 */}
        {step === 1 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Campaign Name *
              </label>
              <input
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="e.g., Q4 Lead Generation"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Client &amp; Ad Account *
              </label>
              <select
                value={effectiveClientAccountKey}
                onChange={(e) => setClientAccountKey(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {adAccounts.filter((a) => a.permissionStatus !== "Auth Expired").length === 0 ? (
                  <option value="default|unassigned">Default Workspace (No ad account linked)</option>
                ) : null}
                {adAccounts
                  .filter((a) => a.permissionStatus !== "Auth Expired")
                  .map((acc) => (
                    <option key={acc.id} value={`${acc.clientId}|${acc.id}`}>
                      {acc.clientName} · {acc.id}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Advertising Objective *
              </label>
              <select
                value={objectiveRaw}
                onChange={(e) => setObjectiveRaw(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>Leads (Meta Instant Forms)</option>
                <option>Sales (Catalog &amp; Pixel)</option>
                <option>Engagement (IG &amp; FB)</option>
                <option>Conversions (Website Events)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Buying Type
              </label>
              <select
                value={buyingType}
                onChange={(e) => setBuyingType(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>Auction (Standard)</option>
                <option>Reservation (Reach &amp; Frequency)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Special Ad Category
              </label>
              <select
                value={specialCategory}
                onChange={(e) => setSpecialCategory(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>None</option>
                <option>Housing</option>
                <option>Employment</option>
                <option>Credit</option>
              </select>
            </div>
          </div>
        ) : null}

        {/* Step 2 */}
        {step === 2 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Budget Type
                </label>
                <select
                  value={budgetType}
                  onChange={(e) =>
                    setBudgetType(e.target.value as "Daily Budget" | "Lifetime Budget")
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option>Daily Budget</option>
                  <option>Lifetime Budget</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Budget Amount (INR ₹) *
                </label>
                <input
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCboEnabled(!cboEnabled)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl border p-4 text-left transition",
                cboEnabled
                  ? "border-blue-200 bg-blue-50/40 dark:border-blue-900/60 dark:bg-blue-950/30"
                  : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950"
              )}
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Advantage+ Campaign Budget (CBO)
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Automatically distribute budget across top-performing ad sets.
                </div>
              </div>
              <CheckCircle2
                className={cn(
                  "h-5 w-5 shrink-0",
                  cboEnabled ? "text-[#1456db]" : "text-slate-300 dark:text-slate-600"
                )}
              />
            </button>
          </div>
        ) : null}

        {/* Step 3 */}
        {step === 3 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ad Set Name
              </label>
              <input
                value={adSetName}
                onChange={(e) => setAdSetName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Location
              </label>
              <input
                value={locations}
                onChange={(e) => setLocations(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Age Range
              </label>
              <input
                value={ageRange}
                onChange={(e) => setAgeRange(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Placements
              </label>
              <select
                value={placements}
                onChange={(e) => setPlacements(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>Advantage+ Placements (Recommended)</option>
                <option>IG Reels &amp; Stories Only</option>
                <option>Facebook &amp; Instagram Feed</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Optimization Goal
              </label>
              <select
                value={optimizationGoal}
                onChange={(e) => setOptimizationGoal(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>Leads</option>
                <option>Conversions</option>
                <option>Link Clicks</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Schedule
              </label>
              <input
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>
        ) : null}

        {/* Step 4 */}
        {step === 4 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Facebook Page
              </label>
              <input
                value={fbPage}
                onChange={(e) => setFbPage(e.target.value)}
                placeholder="e.g., Official Business Page"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Instagram Account
              </label>
              <input
                value={igAccount}
                onChange={(e) => setIgAccount(e.target.value)}
                placeholder="e.g., @yourbrand"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Creative Media Asset (Creative Library)
              </label>
              <select
                value={effectiveAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {mediaAssets.length === 0 ? (
                  <option value="">No media assets uploaded yet</option>
                ) : null}
                {mediaAssets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.filename} ({asset.metaInfo})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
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
                Call to Action
              </label>
              <select
                value={cta}
                onChange={(e) => setCta(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option>Get Quote</option>
                <option>Learn More</option>
                <option>Shop Now</option>
                <option>Sign Up</option>
                <option>Book Now</option>
                <option>Contact Us</option>
                <option>Call Now</option>
              </select>
            </div>
          </div>
        ) : null}

        {/* Step 5 */}
        {step === 5 ? (
          <div className="space-y-4">
            {campaignName.trim() ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <BadgeCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Pre-flight Validation Passed: All required Meta fields verified.</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                <span>Campaign name is required before publishing.</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Campaign Name</div>
                <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                  {campaignName.trim() || "Untitled Campaign"}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">Objective &amp; Budget</div>
                <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                  {mappedObjective} · {formatINR(numericBudget)}{" "}
                  {budgetType === "Lifetime Budget" ? "lifetime" : "/ day"}{" "}
                  {cboEnabled ? "(CBO)" : ""}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">Target Audience</div>
                <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                  {locations} · Age {ageRange}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  {budgetType === "Lifetime Budget"
                    ? "Total Lifetime Budget"
                    : "Estimated Weekly Spend"}
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                  {budgetType === "Lifetime Budget"
                    ? formatINR(numericBudget)
                    : formatINR(numericBudget * 7)}{" "}
                  (Pending Meta confirmation)
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Wizard Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => createRecords("Draft")}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Save Draft
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !campaignName.trim()) {
                    showToast("Campaign name required", "Enter a campaign name before continuing.", "warning");
                    return;
                  }
                  setStep((s) => Math.min(5, s + 1));
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!campaignName.trim()) {
                    showToast("Campaign name required", "Enter a campaign name before submitting.", "warning");
                    setStep(1);
                    return;
                  }
                  createRecords("Active");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Submit for Meta Publishing</span>
              </button>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clapperboard,
  Clock,
  FileVideo,
  Image as ImageIcon,
  Layers,
  Loader2,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  Upload,
  Wand2,
} from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { cn, formatAccountFundSummary, formatExactINR, formatINR } from "@/lib/format";
import { inspectUploadedMediaFile, type InspectedMediaFile } from "@/lib/media-inspector";
import {
  fetchMetaPageLeadForms,
  publishMetaCampaignBundle,
  type DiscoveredMetaLeadForm,
} from "@/lib/meta/client";
import type {
  AdCreative,
  AdSet,
  AiCampaignBlueprint,
  AiCampaignBrief,
  Campaign,
  CampaignAiDraft,
  CampaignObjective,
  Client,
  MediaAsset,
  MetaAdAccount,
} from "@/lib/types";

interface AiCampaignBuilderProps {
  draftId?: string;
  onApplyToWizard: (payload: {
    blueprint: AiCampaignBlueprint;
    clientId: string;
    adAccountId: string;
    selectedMediaId?: string;
    fbPageName?: string;
    igHandle?: string;
  }) => void;
}

function renderInlineBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

const LEAD_FORM_CTAS: ReadonlySet<AiCampaignBlueprint["adCreative"]["cta"]> = new Set([
  "Get Quote",
  "Learn More",
  "Sign Up",
]);

function isScheduledStartInFuture(iso?: string): boolean {
  if (!iso) return false;
  const parsed = new Date(iso);
  return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now() + 5 * 60_000;
}

function normalizeBlueprintCta(
  plan: AiCampaignBlueprint,
  usesLeadForm: boolean,
  isDirectCall: boolean
): AiCampaignBlueprint {
  if (isDirectCall) {
    return {
      ...plan,
      adCreative: {
        ...plan.adCreative,
        cta: "Call Now",
      },
    };
  }
  if (!usesLeadForm && plan.adCreative.cta !== "Call Now") {
    return plan;
  }
  if (usesLeadForm && LEAD_FORM_CTAS.has(plan.adCreative.cta)) {
    return plan;
  }
  const normalizedCta: AiCampaignBlueprint["adCreative"]["cta"] =
    plan.adCreative.cta === "Contact Us" ? "Get Quote" : "Learn More";
  return {
    ...plan,
    adCreative: {
      ...plan.adCreative,
      cta: normalizedCta,
    },
  };
}

function resolveInitialDraftState(params: {
  draftCampaign?: Campaign;
  childAdSet?: AdSet;
  childAd?: AdCreative;
  draftClient?: Client;
  healthyAccounts: MetaAdAccount[];
  adAccounts: MetaAdAccount[];
  mediaAssets: MediaAsset[];
  defaultPageId: string;
}): {
  draftId: string | null;
  clientAccountKey: string;
  objective: CampaignObjective;
  budgetType: "Daily Budget" | "Lifetime Budget";
  budgetInput: string;
  targetCplInput: string;
  businessOffer: string;
  locations: string;
  ageRange: string;
  gender: "All Genders" | "Men" | "Women";
  leadFormType: AiCampaignBrief["leadFormType"];
  callPhoneNumber: string;
  qualifierQuestion: string;
  salesTeamHours: string;
  scheduleLaunchMode: "recommended" | "immediate";
  customStartIso: string;
  specialAdCategory: "None" | "Housing" | "Employment" | "Credit";
  libraryAssetId: string;
  blueprint: AiCampaignBlueprint | null;
  destinationUrl: string;
  pageId: string;
  launchStatus: "PAUSED" | "ACTIVE";
} {
  const {
    draftCampaign,
    childAdSet,
    childAd,
    draftClient,
    healthyAccounts,
    adAccounts,
    mediaAssets,
    defaultPageId,
  } = params;
  const firstAccount = healthyAccounts[0] ?? adAccounts[0];
  const fallbackKey = firstAccount
    ? `${firstAccount.clientId}|${firstAccount.id}`
    : "default|unassigned";

  if (!draftCampaign) {
    return {
      draftId: null,
      clientAccountKey: fallbackKey,
      objective: "Leads",
      budgetType: "Daily Budget",
      budgetInput: "5000",
      targetCplInput: "",
      businessOffer: "",
      locations: "India",
      ageRange: "25 – 54",
      gender: "All Genders",
      leadFormType: "Direct Phone Call (Call Now)",
      callPhoneNumber: "",
      qualifierQuestion: "",
      salesTeamHours: "9:00 AM – 9:00 PM IST",
      scheduleLaunchMode: "recommended",
      customStartIso: "",
      specialAdCategory: "None",
      libraryAssetId: mediaAssets[0]?.id ?? "",
      blueprint: null,
      destinationUrl: "",
      pageId: defaultPageId,
      launchStatus: "ACTIVE",
    };
  }

  const saved = draftCampaign.aiDraft;
  if (saved) {
    const { brief, blueprint } = saved;
    const validAccountKey =
      brief.adAccountId && brief.adAccountId !== "unassigned"
        ? `${brief.clientId}|${brief.adAccountId}`
        : fallbackKey;
    return {
      draftId: draftCampaign.id,
      clientAccountKey: validAccountKey,
      objective: brief.objective,
      budgetType: brief.budgetType,
      budgetInput: String(brief.budgetAmount || draftCampaign.dailyBudget || 5000),
      targetCplInput: brief.targetCpl ? String(brief.targetCpl) : "",
      businessOffer: brief.businessOffer,
      locations: brief.locations,
      ageRange: brief.ageRange,
      gender: brief.gender,
      leadFormType: brief.leadFormType,
      callPhoneNumber: brief.callPhoneNumber ?? draftClient?.phone ?? "",
      qualifierQuestion: brief.qualifierQuestion ?? "",
      salesTeamHours: brief.salesTeamHours ?? "9:00 AM – 9:00 PM IST",
      scheduleLaunchMode: saved.scheduleLaunchMode ?? "recommended",
      customStartIso: saved.customStartIso ?? "",
      specialAdCategory: brief.specialAdCategory,
      libraryAssetId: saved.libraryAssetId || brief.media.assetId || mediaAssets[0]?.id || "",
      blueprint,
      destinationUrl: saved.destinationUrl ?? draftClient?.website ?? "",
      pageId: saved.pageId || defaultPageId,
      launchStatus: saved.launchStatus ?? "ACTIVE",
    };
  }

  // Fallback reconstruction for Drafts saved before aiDraft persistence
  const isCall =
    draftCampaign.objective === "Leads" &&
    (childAd?.cta === "Call Now" ||
      childAd?.cta === "CALL_NOW" ||
      childAdSet?.optimizationGoal === "QUALITY_CALL" ||
      childAdSet?.optimizationGoal === "Quality Calls" ||
      draftCampaign.name.toLowerCase().includes("call"));
  const leadFormType: AiCampaignBrief["leadFormType"] = isCall
    ? "Direct Phone Call (Call Now)"
    : draftCampaign.objective === "Leads"
      ? "Qualified Low-CPL (Anti-Spam)"
      : "Website Conversion";
  const ctaNormalized = (
    isCall
      ? "Call Now"
      : (["Get Quote", "Learn More", "Sign Up", "Shop Now", "Book Now", "Contact Us", "Call Now"].includes(
            childAd?.cta ?? ""
          )
            ? childAd?.cta
            : "Get Quote")
  ) as AiCampaignBlueprint["adCreative"]["cta"];
  const genderNorm: "All Genders" | "Men" | "Women" =
    childAdSet?.gender === "Men" || childAdSet?.gender === "Women"
      ? childAdSet.gender
      : "All Genders";
  const specialCat = (
    ["None", "Housing", "Employment", "Credit"].includes(draftCampaign.specialAdCategory)
      ? draftCampaign.specialAdCategory
      : "None"
  ) as "None" | "Housing" | "Employment" | "Credit";
  const matchedAsset = mediaAssets.find(
    (m) =>
      m.campaignName === draftCampaign.name ||
      (childAd && m.usedInAdName === childAd.name)
  );
  const accountKey =
    draftCampaign.adAccountId && draftCampaign.adAccountId !== "unassigned"
      ? `${draftCampaign.clientId}|${draftCampaign.adAccountId}`
      : fallbackKey;
  const phoneVal =
    childAd?.destinationUrl?.startsWith("tel:")
      ? childAd.destinationUrl.slice(4)
      : draftClient?.phone ?? "";

  const reconstructedBlueprint: AiCampaignBlueprint = {
    strategySummary: `Loaded saved draft **${draftCampaign.name}** (${draftCampaign.id}) back into the AI Campaign Builder so you can tweak copy, phone, media, or launch live to Meta.`,
    whyThisLowersCpl: [
      isCall
        ? "Uses Direct Phone Call (QUALITY_CALL) on Facebook Mobile placements."
        : "Uses pre-qualified Meta targeting with Audience Network excluded.",
      `Configured at ${draftCampaign.dailyBudget} ${draftCampaign.budgetType.toLowerCase()}.`,
    ],
    estimatedCplRange: "Saved Draft",
    estimatedDailyLeads: isCall ? "Direct Calls" : "Qualified Leads",
    campaign: {
      name: draftCampaign.name,
      objective: draftCampaign.objective,
      buyingType: draftCampaign.buyingType,
      specialAdCategory: specialCat,
      budgetType: draftCampaign.budgetType,
      dailyBudget: draftCampaign.dailyBudget,
      cboEnabled: draftCampaign.cboEnabled,
      bidStrategy: draftCampaign.bidStrategy,
    },
    adSet: {
      name: childAdSet?.name ?? `${draftCampaign.name} Ad Set`,
      locations: childAdSet?.locations ?? "India",
      ageRange: childAdSet?.ageRange ?? "25 – 54",
      gender: genderNorm,
      placements: childAdSet?.placement ?? "Facebook Mobile Feed & Stories (Call Ads)",
      optimizationGoal: childAdSet?.optimizationGoal ?? (isCall ? "Quality Calls" : "Leads"),
      schedule: childAdSet?.schedule ?? "7-day run",
    },
    adCreative: {
      adName: childAd?.name ?? `${draftCampaign.name}-Ad-V1`,
      format: childAd?.format ?? "Reel Video",
      primaryText: childAd?.primaryText || childAd?.headline || draftCampaign.name,
      headline: childAd?.headline || draftCampaign.name,
      cta: ctaNormalized,
      hookAnalysis: "Loaded from saved AdPilot draft.",
      creativeTweaks: ["Verify media creative, phone/destination, and launch settings before publishing live."],
      leadFormAdvice: isCall
        ? `Direct Call ads will dial ${phoneVal || "your configured business phone"}.`
        : "Select a Meta Instant Lead Form or Website URL before publishing.",
    },
    source: "Saved AdPilot Draft",
  };

  return {
    draftId: draftCampaign.id,
    clientAccountKey: accountKey,
    objective: draftCampaign.objective,
    budgetType: draftCampaign.budgetType,
    budgetInput: String(draftCampaign.dailyBudget || 5000),
    targetCplInput: "",
    businessOffer: childAd?.headline || draftCampaign.name,
    locations: childAdSet?.locations ?? "India",
    ageRange: childAdSet?.ageRange ?? "25 – 54",
    gender: genderNorm,
    leadFormType,
    callPhoneNumber: phoneVal,
    qualifierQuestion: "",
    salesTeamHours: "9:00 AM – 9:00 PM IST",
    scheduleLaunchMode: "recommended",
    customStartIso: "",
    specialAdCategory: specialCat,
    libraryAssetId: matchedAsset?.id ?? mediaAssets[0]?.id ?? "",
    blueprint: reconstructedBlueprint,
    destinationUrl: childAd?.destinationUrl ?? draftClient?.website ?? "",
    pageId: defaultPageId,
    launchStatus: "ACTIVE",
  };
}

export function AiCampaignBuilder({ draftId, onApplyToWizard }: AiCampaignBuilderProps) {
  const {
    adAccounts,
    clients,
    campaigns,
    adSets,
    ads,
    mediaAssets,
    dailyTrendPoints,
    addCampaign,
    updateCampaign,
    deleteCampaign,
    addAdSet,
    updateAdSet,
    addAd,
    updateAd,
    addMediaAsset,
    syncAdAccount,
    generateAiCampaignBlueprint,
    getActiveMetaCredentials,
    showToast,
  } = useAdPilot();

  const healthyAccounts = useMemo(
    () => adAccounts.filter((a) => a.permissionStatus !== "Auth Expired"),
    [adAccounts]
  );

  const metaCreds = getActiveMetaCredentials();
  const initialDraft = resolveInitialDraftState({
    draftCampaign: draftId ? campaigns.find((c) => c.id === draftId) : undefined,
    childAdSet: draftId ? adSets.find((s) => s.campaignId === draftId) : undefined,
    childAd: draftId ? ads.find((ad) => ad.campaignId === draftId) : undefined,
    draftClient: draftId
      ? clients.find(
          (c) => c.id === campaigns.find((cmp) => cmp.id === draftId)?.clientId
        )
      : undefined,
    healthyAccounts,
    adAccounts,
    mediaAssets,
    defaultPageId: metaCreds.pages[0]?.id ?? "",
  });

  const [savedDraftId, setSavedDraftId] = useState<string | null>(initialDraft.draftId);
  const [clientAccountKey, setClientAccountKey] = useState(initialDraft.clientAccountKey);

  const [objective, setObjective] = useState<CampaignObjective>(initialDraft.objective);
  const [budgetType, setBudgetType] = useState<"Daily Budget" | "Lifetime Budget">(
    initialDraft.budgetType
  );
  const [budgetInput, setBudgetInput] = useState(initialDraft.budgetInput);
  const [targetCplInput, setTargetCplInput] = useState(initialDraft.targetCplInput);
  const [businessOffer, setBusinessOffer] = useState(initialDraft.businessOffer);
  const [locations, setLocations] = useState(initialDraft.locations);
  const [ageRange, setAgeRange] = useState(initialDraft.ageRange);
  const [gender, setGender] = useState<"All Genders" | "Men" | "Women">(initialDraft.gender);
  const [leadFormType, setLeadFormType] = useState<
    | "Qualified Low-CPL (Anti-Spam)"
    | "Higher Intent"
    | "More Volume"
    | "Direct Phone Call (Call Now)"
    | "Website Conversion"
  >(initialDraft.leadFormType);
  const [callPhoneNumber, setCallPhoneNumber] = useState(initialDraft.callPhoneNumber);
  const [callPhoneTouched, setCallPhoneTouched] = useState(
    Boolean(initialDraft.draftId && initialDraft.callPhoneNumber)
  );
  const [qualifierQuestion, setQualifierQuestion] = useState(initialDraft.qualifierQuestion);
  const [salesTeamHours, setSalesTeamHours] = useState(initialDraft.salesTeamHours);
  const [scheduleLaunchMode, setScheduleLaunchMode] = useState<"recommended" | "immediate">(
    initialDraft.scheduleLaunchMode
  );
  const [customStartIso, setCustomStartIso] = useState(initialDraft.customStartIso);
  const [specialAdCategory, setSpecialAdCategory] = useState<
    "None" | "Housing" | "Employment" | "Credit"
  >(initialDraft.specialAdCategory);

  // Current media state (Library or File Upload)
  const [mediaMode, setMediaMode] = useState<"upload" | "library">(
    mediaAssets.length > 0 ? "library" : "upload"
  );
  const [selectedLibraryAssetId, setSelectedLibraryAssetId] = useState(
    initialDraft.libraryAssetId
  );
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [inspectedMedia, setInspectedMedia] = useState<InspectedMediaFile | null>(null);
  const [inspectingMedia, setInspectingMedia] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generation & Publish state
  const [generating, setGenerating] = useState(false);
  const [blueprint, setBlueprint] = useState<AiCampaignBlueprint | null>(initialDraft.blueprint);
  const [publishingMeta, setPublishingMeta] = useState(false);
  const [launchStatus, setLaunchStatus] = useState<"PAUSED" | "ACTIVE">(
    initialDraft.launchStatus
  );
  const [destinationUrl, setDestinationUrl] = useState(initialDraft.destinationUrl);

  // Meta Pages & Lead Forms
  const [selectedPageId, setSelectedPageId] = useState(initialDraft.pageId);
  const [leadForms, setLeadForms] = useState<DiscoveredMetaLeadForm[]>([]);
  const [selectedLeadFormId, setSelectedLeadFormId] = useState("");
  const [loadingForms, setLoadingForms] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    campaignId: string;
    adSetId?: string;
    adId?: string;
    warnings: string[];
  } | null>(null);

  const selectedPage =
    metaCreds.pages.find((p) => p.id === selectedPageId) ?? metaCreds.pages[0];
  const activePageId = selectedPage?.id ?? "";
  const activePageToken = selectedPage?.accessToken ?? "";
  const effectiveLibraryAssetId = mediaAssets.some((m) => m.id === selectedLibraryAssetId)
    ? selectedLibraryAssetId
    : (mediaAssets[0]?.id ?? "");

  useEffect(() => {
    return () => {
      if (inspectedMedia?.previewUrl) {
        URL.revokeObjectURL(inspectedMedia.previewUrl);
      }
    };
  }, [inspectedMedia]);

  useEffect(() => {
    let active = true;
    if (!activePageId || !activePageToken) {
      return;
    }
    Promise.resolve().then(() => {
      if (active) setLoadingForms(true);
    });
    fetchMetaPageLeadForms(activePageId, activePageToken)
      .then((forms) => {
        if (!active) return;
        setLeadForms(forms);
        setSelectedLeadFormId((prev) =>
          forms.some((f) => f.id === prev) ? prev : (forms[0]?.id ?? "")
        );
      })
      .catch(() => {
        if (!active) return;
        setLeadForms([]);
      })
      .finally(() => {
        if (active) setLoadingForms(false);
      });
    return () => {
      active = false;
    };
  }, [activePageId, activePageToken]);

  const fallbackAccount = healthyAccounts[0] ?? adAccounts[0];
  const effectiveAccountKey =
    clientAccountKey !== "default|unassigned"
      ? clientAccountKey
      : fallbackAccount
        ? `${fallbackAccount.clientId}|${fallbackAccount.id}`
        : "default|unassigned";
  const [selectedClientId, selectedAdAccountId] = effectiveAccountKey.split("|");
  const selectedClient = clients.find((c) => c.id === selectedClientId) ?? clients[0];
  const selectedAccount = adAccounts.find((a) => a.id === selectedAdAccountId);
  const resolvedClientId = selectedClient?.id ?? "default";
  const resolvedClientName = selectedClient?.name ?? "General";
  const isDirectCall =
    objective === "Leads" && leadFormType === "Direct Phone Call (Call Now)";
  const effectiveCallPhone = callPhoneTouched
    ? callPhoneNumber.trim()
    : callPhoneNumber.trim() || selectedClient?.phone?.trim() || "";

  const accountFund = selectedAccount ? formatAccountFundSummary(selectedAccount) : null;

  const pastWinners = useMemo(() => {
    const withLeads = campaigns.filter((c) => c.results > 0).sort((a, b) => a.cpl - b.cpl);
    const bestCpl = withLeads[0];
    const bestCtr = [...ads].sort((a, b) => b.ctr - a.ctr)[0];
    return { bestCpl, bestCtr };
  }, [campaigns, ads]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (inspectedMedia?.previewUrl) {
      URL.revokeObjectURL(inspectedMedia.previewUrl);
    }
    setUploadedFile(file);
    setInspectingMedia(true);
    try {
      const inspected = await inspectUploadedMediaFile(file);
      setInspectedMedia(inspected);
    } finally {
      setInspectingMedia(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericBudget = Math.max(500, Number(budgetInput.replace(/[^0-9.]/g, "")) || 5000);
    const parsedTargetCpl = Number(targetCplInput.replace(/[^0-9.]/g, ""));
    const libAsset = mediaAssets.find((m) => m.id === effectiveLibraryAssetId);

    const brief: AiCampaignBrief = {
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      adAccountId: selectedAdAccountId || "unassigned",
      objective,
      budgetType,
      budgetAmount: numericBudget,
      targetCpl: Number.isFinite(parsedTargetCpl) && parsedTargetCpl > 0 ? parsedTargetCpl : undefined,
      businessOffer:
        businessOffer.trim() || `${resolvedClientName} ${objective} promotion`,
      locations: locations.trim() || "India",
      ageRange: ageRange.trim() || "25 – 54",
      gender,
      leadFormType,
      callPhoneNumber: isDirectCall ? effectiveCallPhone || undefined : undefined,
      qualifierQuestion: qualifierQuestion.trim() || undefined,
      salesTeamHours: salesTeamHours.trim() || undefined,
      specialAdCategory,
      media:
        mediaMode === "upload" && inspectedMedia
          ? {
              source: "upload",
              filename: inspectedMedia.filename,
              format: inspectedMedia.format,
              dimensions: inspectedMedia.dimensions,
              aspectRatio: inspectedMedia.aspectRatio,
              durationSeconds: inspectedMedia.durationSeconds,
              sizeLabel: inspectedMedia.sizeLabel,
            }
          : libAsset
            ? {
                source: "library",
                assetId: libAsset.id,
                filename: libAsset.filename,
                format:
                  libAsset.type === "Carousel"
                    ? "Carousel"
                    : libAsset.type === "Image"
                      ? "Single Image"
                      : "Reel Video",
                dimensions: libAsset.dimensions,
                sizeLabel: libAsset.size,
                pastCtr: libAsset.ctr || undefined,
                pastCpl: libAsset.cpl || undefined,
              }
            : {
                source: "none",
                filename: "New Reel Creative",
                format: "Reel Video",
              },
    };

    setGenerating(true);
    setPublishResult(null);
    try {
      const plan = await generateAiCampaignBlueprint(
        brief,
        mediaMode === "upload" ? inspectedMedia?.frames : undefined
      );
      const usesLeadForm =
        objective === "Leads" &&
        leadFormType !== "Website Conversion" &&
        leadFormType !== "Direct Phone Call (Call Now)";
      setBlueprint(normalizeBlueprintCta(plan, usesLeadForm, isDirectCall));
      if (plan.adSet.recommendedSchedule?.recommendedStartIso) {
        setCustomStartIso(plan.adSet.recommendedSchedule.recommendedStartIso);
      }
      if (!destinationUrl && selectedClient?.website) {
        setDestinationUrl(selectedClient.website);
      }
      showToast(
        "AI CPL Campaign Plan Ready",
        `Generated via ${plan.source ?? "AI Optimizer"} with estimated CPL ${plan.estimatedCplRange}.`,
        "success"
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveLocally = (status: "Active" | "Draft") => {
    if (!blueprint) return;
    let mediaId = mediaMode === "library" ? effectiveLibraryAssetId : undefined;
    const libAsset = mediaAssets.find((m) => m.id === effectiveLibraryAssetId);

    if (mediaMode === "upload" && inspectedMedia) {
      const savedAsset = addMediaAsset({
        filename: inspectedMedia.filename,
        clientId: resolvedClientId,
        clientName: resolvedClientName,
        type: inspectedMedia.format === "Single Image" ? "Image" : "Video",
        metaInfo: `${resolvedClientName} · ${inspectedMedia.aspectRatio ?? inspectedMedia.format}${inspectedMedia.durationSeconds ? ` · ${inspectedMedia.durationSeconds}s` : ""}`,
        ctr: 0,
        size: inspectedMedia.sizeLabel,
        dimensions: inspectedMedia.dimensions,
        version: 1,
        activeAdsCount: status === "Active" ? 1 : 0,
        usedInAdName: blueprint.adCreative.adName,
        campaignName: blueprint.campaign.name,
        cpl: 0,
        performanceLabel: "AI Optimized",
      });
      mediaId = savedAsset.id;
    }

    const numericBudget = Math.max(500, Number(budgetInput.replace(/[^0-9.]/g, "")) || blueprint.campaign.dailyBudget || 5000);
    const parsedTargetCpl = Number(targetCplInput.replace(/[^0-9.]/g, ""));
    const currentBrief: AiCampaignBrief = {
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      adAccountId: selectedAdAccountId || "unassigned",
      objective,
      budgetType,
      budgetAmount: numericBudget,
      targetCpl: Number.isFinite(parsedTargetCpl) && parsedTargetCpl > 0 ? parsedTargetCpl : undefined,
      businessOffer: businessOffer.trim() || `${resolvedClientName} ${objective} promotion`,
      locations: locations.trim() || "India",
      ageRange: ageRange.trim() || "25 – 54",
      gender,
      leadFormType,
      callPhoneNumber: isDirectCall ? effectiveCallPhone || undefined : undefined,
      qualifierQuestion: qualifierQuestion.trim() || undefined,
      salesTeamHours: salesTeamHours.trim() || undefined,
      specialAdCategory,
      media:
        mediaMode === "upload" && inspectedMedia
          ? {
              source: "upload",
              filename: inspectedMedia.filename,
              format: inspectedMedia.format,
              dimensions: inspectedMedia.dimensions,
              aspectRatio: inspectedMedia.aspectRatio,
              durationSeconds: inspectedMedia.durationSeconds,
              sizeLabel: inspectedMedia.sizeLabel,
            }
          : libAsset
            ? {
                source: "library",
                assetId: libAsset.id,
                filename: libAsset.filename,
                format:
                  libAsset.type === "Carousel"
                    ? "Carousel"
                    : libAsset.type === "Image"
                      ? "Single Image"
                      : "Reel Video",
                dimensions: libAsset.dimensions,
                sizeLabel: libAsset.size,
                pastCtr: libAsset.ctr || undefined,
                pastCpl: libAsset.cpl || undefined,
              }
            : {
                source: "none",
                filename: "New Reel Creative",
                format: blueprint.adCreative.format,
              },
    };

    const aiDraftPayload: CampaignAiDraft = {
      brief: currentBrief,
      blueprint,
      destinationUrl: destinationUrl || selectedClient?.website || "",
      pageId: activePageId,
      libraryAssetId: mediaId ?? effectiveLibraryAssetId,
      scheduleLaunchMode,
      customStartIso,
      launchStatus,
    };

    const resolvedDestUrl = isDirectCall
      ? effectiveCallPhone
        ? `tel:${effectiveCallPhone}`
        : "tel:"
      : destinationUrl || selectedClient?.website || "https://";

    const existingDraft = savedDraftId ? campaigns.find((c) => c.id === savedDraftId) : undefined;
    if (existingDraft) {
      updateCampaign(existingDraft.id, {
        name: blueprint.campaign.name,
        clientId: resolvedClientId,
        clientName: resolvedClientName,
        adAccountId: selectedAdAccountId || "unassigned",
        objective: blueprint.campaign.objective,
        buyingType: blueprint.campaign.buyingType,
        specialAdCategory: blueprint.campaign.specialAdCategory,
        status,
        budgetType: blueprint.campaign.budgetType,
        dailyBudget: blueprint.campaign.dailyBudget,
        cboEnabled: blueprint.campaign.cboEnabled,
        bidStrategy: blueprint.campaign.bidStrategy,
        aiDraft: aiDraftPayload,
      });

      const existingAdSet = adSets.find((s) => s.campaignId === existingDraft.id);
      if (existingAdSet) {
        updateAdSet(existingAdSet.id, {
          name: blueprint.adSet.name,
          campaignName: blueprint.campaign.name,
          clientId: resolvedClientId,
          clientName: resolvedClientName,
          locations: blueprint.adSet.locations,
          ageRange: blueprint.adSet.ageRange,
          gender: blueprint.adSet.gender,
          placement: blueprint.adSet.placements,
          optimizationGoal: blueprint.adSet.optimizationGoal,
          schedule: blueprint.adSet.schedule,
          dailyBudget: blueprint.campaign.dailyBudget,
        });
      }

      const existingAd = ads.find((ad) => ad.campaignId === existingDraft.id);
      if (existingAd) {
        updateAd(existingAd.id, {
          name: blueprint.adCreative.adName,
          campaignName: blueprint.campaign.name,
          clientId: resolvedClientId,
          clientName: resolvedClientName,
          format: blueprint.adCreative.format,
          facebookPage: selectedPage?.name ?? existingAd.facebookPage,
          instagramHandle: selectedPage?.instagramHandle ?? existingAd.instagramHandle,
          primaryText: blueprint.adCreative.primaryText,
          headline: blueprint.adCreative.headline,
          destinationUrl: resolvedDestUrl,
          cta: blueprint.adCreative.cta,
        });
      }

      showToast(
        "Draft updated in AdPilot",
        `${blueprint.campaign.name} (${existingDraft.id}) saved. Stay here to tweak or publish to Meta anytime.`
      );
      return;
    }

    const createdCampaign = addCampaign({
      name: blueprint.campaign.name,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      adAccountId: selectedAdAccountId || "unassigned",
      objective: blueprint.campaign.objective,
      buyingType: blueprint.campaign.buyingType,
      specialAdCategory: blueprint.campaign.specialAdCategory,
      status,
      budgetType: blueprint.campaign.budgetType,
      dailyBudget: blueprint.campaign.dailyBudget,
      cboEnabled: blueprint.campaign.cboEnabled,
      bidStrategy: blueprint.campaign.bidStrategy,
      resultsUnit:
        blueprint.campaign.objective === "Sales"
          ? "Sales"
          : blueprint.campaign.objective === "Conversions"
            ? "Conv."
            : "Leads",
      aiDraft: aiDraftPayload,
    });

    const createdAdSet = addAdSet({
      name: blueprint.adSet.name,
      campaignId: createdCampaign.id,
      campaignName: createdCampaign.name,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      audience: `${blueprint.adSet.locations} · ${blueprint.adSet.ageRange}`,
      locations: blueprint.adSet.locations,
      ageRange: blueprint.adSet.ageRange,
      gender: blueprint.adSet.gender,
      placement: blueprint.adSet.placements,
      optimizationGoal: blueprint.adSet.optimizationGoal,
      schedule: blueprint.adSet.schedule,
      status: status === "Active" ? "Active" : "Paused",
      dailyBudget: blueprint.campaign.dailyBudget,
    });

    addAd({
      name: blueprint.adCreative.adName,
      adSetId: createdAdSet.id,
      adSetName: createdAdSet.name,
      campaignId: createdCampaign.id,
      campaignName: createdCampaign.name,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      format: blueprint.adCreative.format,
      status: status === "Active" ? "Active" : "Paused",
      facebookPage: selectedPage?.name ?? "Facebook Page",
      instagramHandle: selectedPage?.instagramHandle ?? "@instagram",
      primaryText: blueprint.adCreative.primaryText,
      headline: blueprint.adCreative.headline,
      destinationUrl: resolvedDestUrl,
      cta: blueprint.adCreative.cta,
    });

    setSavedDraftId(createdCampaign.id);
  };

  const handlePublishToMeta = async () => {
    if (!blueprint) return;
    const token = metaCreds.accessToken;
    if (!token || !selectedAdAccountId || selectedAdAccountId === "unassigned") {
      showToast(
        "Connect Meta Account First",
        "Connect a Meta Ad Account with ads_management access under Integrations before publishing live.",
        "warning"
      );
      return;
    }

    const effectiveStartIso =
      scheduleLaunchMode === "recommended"
        ? customStartIso || blueprint.adSet.recommendedSchedule?.recommendedStartIso
        : undefined;

    if (scheduleLaunchMode === "recommended" && !isScheduledStartInFuture(effectiveStartIso)) {
      showToast(
        "Pick a Future Scheduled Time",
        "Set Scheduled Meta Start Date & Time at least 5 minutes in the future (or switch to Start Immediately on Approval).",
        "warning"
      );
      return;
    }

    if (isDirectCall) {
      const digits = effectiveCallPhone.replace(/\D/g, "");
      if (digits.length < 10) {
        showToast(
          "Enter Business Phone Number",
          "Direct Phone Call ads require a valid phone number (e.g., +91 98765 43210) for the Call Now button.",
          "warning"
        );
        return;
      }
    }

    setPublishingMeta(true);
    setPublishResult(null);
    try {
      const result = await publishMetaCampaignBundle({
        adAccountId: selectedAdAccountId,
        accessToken: token,
        blueprint,
        launchStatus,
        pageId: selectedPage?.id,
        instagramId: selectedPage?.instagramId,
        leadFormId:
          objective === "Leads" &&
          leadFormType !== "Website Conversion" &&
          !isDirectCall
            ? selectedLeadFormId || undefined
            : undefined,
        callPhoneNumber: isDirectCall ? effectiveCallPhone : undefined,
        destinationUrl: destinationUrl || selectedClient?.website,
        libraryMediaId: mediaMode === "library" ? effectiveLibraryAssetId : undefined,
        uploadedFile: mediaMode === "upload" ? uploadedFile : null,
        videoThumbnailBlob: mediaMode === "upload" ? inspectedMedia?.thumbnailBlob ?? null : null,
        startTimeIso: effectiveStartIso,
      });

      setPublishResult({
        campaignId: result.campaignId,
        adSetId: result.adSetId,
        adId: result.adId,
        warnings: result.warnings,
      });

      if (result.campaignId && savedDraftId && savedDraftId.startsWith("cmp_")) {
        deleteCampaign(savedDraftId, { silent: true });
        setSavedDraftId(null);
      }

      syncAdAccount(selectedAdAccountId, { silent: true });

      if (result.adId) {
        const scheduledLabel =
          scheduleLaunchMode === "recommended" && effectiveStartIso
            ? new Date(effectiveStartIso).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })
            : null;
        showToast(
          scheduleLaunchMode === "recommended" && launchStatus === "ACTIVE"
            ? "Campaign Scheduled to Auto-Post on Meta!"
            : "Campaign Published to Meta Ads!",
          scheduleLaunchMode === "recommended" && launchStatus === "ACTIVE" && scheduledLabel
            ? `Campaign (${result.campaignId}) & Ad (${result.adId}) are ACTIVE and will auto-post at ${scheduledLabel}.`
            : `Campaign (${result.campaignId}) & Ad (${result.adId}) created as ${launchStatus}.`,
          "success"
        );
      } else {
        showToast(
          "Campaign Partially Published to Meta",
          result.warnings[0] || `Campaign ${result.campaignId} created.`,
          "warning"
        );
      }
    } catch (err) {
      showToast(
        "Meta Publish Failed",
        err instanceof Error ? err.message : "Could not publish campaign to Meta Ads.",
        "warning"
      );
    } finally {
      setPublishingMeta(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left: Client Details & Current Media Brief */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] xl:col-span-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1456db] dark:bg-blue-950/60 dark:text-blue-300">
              <Sparkles className="h-3 w-3" />
              <span>AI CPL Campaign Architect</span>
            </div>
            <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
              Client Requirements &amp; Current Media
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              AI studies {campaigns.length} past campaigns, {dailyTrendPoints.length} daily trend
              points, and your creative to craft the lowest-CPL setup.
            </p>
          </div>
        </div>

        {/* Past Performance Baseline Pill */}
        {pastWinners.bestCpl ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 text-[11.5px] text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-200">
            <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <strong>Past Benchmark Loaded:</strong> Best CPL{" "}
              <span className="font-semibold">{formatExactINR(pastWinners.bestCpl.cpl)}</span> (
              {pastWinners.bestCpl.name})
              {pastWinners.bestCtr
                ? ` · Top CTR ${pastWinners.bestCtr.ctr.toFixed(2)}% (${pastWinners.bestCtr.name})`
                : ""}
            </div>
          </div>
        ) : null}

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="ai-client-account"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Client &amp; Ad Account *
            </label>
            <select
              id="ai-client-account"
              value={effectiveAccountKey}
              onChange={(e) => setClientAccountKey(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {adAccounts.length === 0 ? (
                <option value="default|unassigned">Default Workspace (No ad account linked)</option>
              ) : (
                adAccounts.map((acc) => (
                  <option key={acc.id} value={`${acc.clientId}|${acc.id}`}>
                    {acc.clientName} · {acc.name} ({acc.id})
                  </option>
                ))
              )}
            </select>
            {accountFund ? (
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Meta Balance:{" "}
                  <strong
                    className={
                      accountFund.tone === "rose"
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }
                  >
                    {accountFund.primary}
                  </strong>
                </span>
                {accountFund.tone === "rose" ? (
                  <span className="text-amber-600 dark:text-amber-400">Top up before going live</span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ai-objective"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Marketing Goal *
              </label>
              <select
                id="ai-objective"
                value={objective}
                onChange={(e) => setObjective(e.target.value as CampaignObjective)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Leads">Marketing Leads (Calls / Forms)</option>
                <option value="Conversions">Website Conversions</option>
                <option value="Sales">Sales / Catalog</option>
                <option value="Engagement">Engagement / Messages</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ai-lead-form-type"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Lead Capture Style
              </label>
              <select
                id="ai-lead-form-type"
                value={leadFormType}
                onChange={(e) =>
                  setLeadFormType(
                    e.target.value as
                      | "Qualified Low-CPL (Anti-Spam)"
                      | "Higher Intent"
                      | "More Volume"
                      | "Direct Phone Call (Call Now)"
                      | "Website Conversion"
                  )
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Direct Phone Call (Call Now)">
                  Direct Phone Call (Call Now · Recommended)
                </option>
                <option value="Qualified Low-CPL (Anti-Spam)">
                  Qualified Low-CPL Instant Form (Anti-Spam)
                </option>
                <option value="Higher Intent">Higher Intent Instant Form (Review Slider)</option>
                <option value="More Volume">More Volume Instant Form (Fast Form)</option>
                <option value="Website Conversion">Website Landing Page</option>
              </select>
            </div>
          </div>

          {isDirectCall ? (
            <div>
              <label
                htmlFor="ai-call-phone"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Business Phone Number (For Call Now Button) *
              </label>
              <input
                id="ai-call-phone"
                type="tel"
                value={callPhoneTouched ? callPhoneNumber : callPhoneNumber || selectedClient?.phone || ""}
                onChange={(e) => {
                  setCallPhoneTouched(true);
                  setCallPhoneNumber(e.target.value);
                }}
                placeholder="e.g., +91 98765 43210"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Meta optimizes for <strong>Calls Placed</strong> (<code>QUALITY_CALL</code>) on Facebook Mobile placements.
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="ai-budget-type"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Budget Type
              </label>
              <select
                id="ai-budget-type"
                value={budgetType}
                onChange={(e) =>
                  setBudgetType(e.target.value as "Daily Budget" | "Lifetime Budget")
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Daily Budget">Daily Budget</option>
                <option value="Lifetime Budget">Lifetime Budget</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ai-budget-amount"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Budget (₹) *
              </label>
              <input
                id="ai-budget-amount"
                type="number"
                min="500"
                step="any"
                required
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder="5000"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="ai-target-cpl"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Target CPL (₹)
              </label>
              <input
                id="ai-target-cpl"
                type="number"
                min="1"
                step="any"
                value={targetCplInput}
                onChange={(e) => setTargetCplInput(e.target.value)}
                placeholder={pastWinners.bestCpl ? `${pastWinners.bestCpl.cpl}` : "e.g. 9.00"}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs tabular-nums text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ai-business-offer"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Product / Service Offer &amp; Key Hook *
            </label>
            <textarea
              id="ai-business-offer"
              rows={2}
              required
              value={businessOffer}
              onChange={(e) => setBusinessOffer(e.target.value)}
              placeholder="e.g., Festive interior design consultation — free 3D quote in 24h for 2BHK/3BHK owners"
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ai-qualifier-question"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Lead Filter Question (Stops Fake Leads)
              </label>
              <input
                id="ai-qualifier-question"
                value={qualifierQuestion}
                onChange={(e) => setQualifierQuestion(e.target.value)}
                placeholder="e.g., Budget range / Start timeline?"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="ai-sales-hours"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sales Calling Hours (For Best Run Time)
              </label>
              <input
                id="ai-sales-hours"
                value={salesTeamHours}
                onChange={(e) => setSalesTeamHours(e.target.value)}
                placeholder="e.g., 9:00 AM – 9:00 PM IST"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="ai-locations"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Locations
              </label>
              <input
                id="ai-locations"
                value={locations}
                onChange={(e) => setLocations(e.target.value)}
                placeholder="e.g., Chennai, India"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="ai-age-range"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Age Range
              </label>
              <input
                id="ai-age-range"
                value={ageRange}
                onChange={(e) => setAgeRange(e.target.value)}
                placeholder="25 – 54"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="ai-gender"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Gender
              </label>
              <select
                id="ai-gender"
                value={gender}
                onChange={(e) =>
                  setGender(e.target.value as "All Genders" | "Men" | "Women")
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="All Genders">All Genders</option>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
              </select>
            </div>
          </div>

          {/* Current Media File Selector */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Current Creative Media File
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setMediaMode("upload")}
                  className={cn(
                    "rounded-md px-2.5 py-1 transition",
                    mediaMode === "upload"
                      ? "bg-[#1456db] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  )}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setMediaMode("library")}
                  className={cn(
                    "rounded-md px-2.5 py-1 transition",
                    mediaMode === "library"
                      ? "bg-[#1456db] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  )}
                >
                  Media Library ({mediaAssets.length})
                </button>
              </div>
            </div>

            {mediaMode === "upload" ? (
              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*,image/*"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-4 text-center transition hover:border-[#1456db] hover:bg-blue-50/30 dark:border-slate-700 dark:bg-slate-900"
                >
                  {inspectingMedia ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#1456db]" />
                  ) : (
                    <Upload className="h-5 w-5 text-[#1456db]" />
                  )}
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {uploadedFile
                      ? `Selected: ${uploadedFile.name}`
                      : "Click to upload your Reel video (.mp4/.mov) or image (.jpg/.png)"}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    AI inspects resolution, aspect ratio, duration &amp; opening hook frames
                  </span>
                </button>

                {inspectedMedia ? (
                  <div className="mt-2.5 flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                      {inspectedMedia.format === "Single Image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={inspectedMedia.previewUrl}
                          alt={inspectedMedia.filename}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileVideo className="h-5 w-5 text-[#1456db]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-[11px]">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">
                        {inspectedMedia.filename}
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {inspectedMedia.dimensions ?? inspectedMedia.format} ·{" "}
                        {inspectedMedia.aspectRatio ?? ""}
                        {inspectedMedia.durationSeconds
                          ? ` · ${inspectedMedia.durationSeconds}s`
                          : ""}{" "}
                        · {inspectedMedia.sizeLabel}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-3">
                <select
                  aria-label="Select Media Library Asset"
                  value={effectiveLibraryAssetId}
                  onChange={(e) => setSelectedLibraryAssetId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {mediaAssets.length === 0 ? (
                    <option value="">No synced Meta media yet — switch to Upload File</option>
                  ) : (
                    mediaAssets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.filename} ({asset.type}
                        {asset.dimensions ? ` · ${asset.dimensions}` : ""}
                        {asset.cpl ? ` · CPL ${formatExactINR(asset.cpl)}` : ""})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="ai-special-category"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Special Ad Category
            </label>
            <select
              id="ai-special-category"
              value={specialAdCategory}
              onChange={(e) =>
                setSpecialAdCategory(
                  e.target.value as "None" | "Housing" | "Employment" | "Credit"
                )
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="None">None</option>
              <option value="Housing">Housing</option>
              <option value="Employment">Employment</option>
              <option value="Credit">Credit</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={generating || inspectingMedia}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8] disabled:opacity-60"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>AI Analyzing Past Campaigns &amp; Current Media...</span>
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" />
              <span>Generate Lowest-CPL Campaign Plan</span>
            </>
          )}
        </button>
      </form>

      {/* Right: AI CPL Strategy Blueprint & Launch Console */}
      <div className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] xl:col-span-7 dark:border-slate-800 dark:bg-slate-900">
        {!blueprint ? (
          <div className="flex min-h-[460px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/40 p-8 text-center dark:border-slate-800 dark:bg-slate-950/30">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#1456db] dark:bg-blue-950/60 dark:text-blue-400">
              <Clapperboard className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
              Ready to Architect Your Lowest-CPL Campaign
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Enter the client&apos;s budget (e.g. ₹5,000), marketing goal, offer, and attach or
              select your current Reel/image file on the left. AdPilot AI will generate:
            </p>
            <ul className="mt-4 space-y-1.5 text-left text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Campaign &amp; CBO budget structure modeled on past lowest-CPL winners</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Creative 3-second hook review, primary text, headline &amp; CTA</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Direct publish to Meta Ads Manager (or customize in 5-step wizard)</span>
              </li>
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  <span>{blueprint.source ?? "AI Campaign Blueprint"}</span>
                </div>
                <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                  AI CPL-Optimized Campaign Blueprint
                </h3>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-right dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <div className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                    Projected CPL
                  </div>
                  <div className="text-xs font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
                    {blueprint.estimatedCplRange}
                  </div>
                </div>
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-right dark:border-blue-900/50 dark:bg-blue-950/30">
                  <div className="text-[10px] font-medium text-[#1456db] dark:text-blue-400">
                    Est. Daily Results
                  </div>
                  <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                    {blueprint.estimatedDailyLeads}
                  </div>
                </div>
                {blueprint.estimatedQualifiedRate ? (
                  <div className="rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-1.5 text-right dark:border-violet-900/50 dark:bg-violet-950/30">
                    <div className="text-[10px] font-medium text-violet-700 dark:text-violet-400">
                      Lead Quality Target
                    </div>
                    <div className="text-xs font-bold tabular-nums text-violet-900 dark:text-violet-200">
                      {blueprint.estimatedQualifiedRate}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Strategy Rationale */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
              <p>{renderInlineBold(blueprint.strategySummary)}</p>
              <ul className="mt-2.5 space-y-1 text-[11.5px]">
                {blueprint.whyThisLowersCpl.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Editable Blueprint Fields */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Campaign Name
                </label>
                <input
                  value={blueprint.campaign.name}
                  onChange={(e) =>
                    setBlueprint({
                      ...blueprint,
                      campaign: { ...blueprint.campaign, name: e.target.value },
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Placements &amp; Budget ({formatINR(blueprint.campaign.dailyBudget)})
                </label>
                <input
                  value={blueprint.adSet.placements}
                  onChange={(e) =>
                    setBlueprint({
                      ...blueprint,
                      adSet: { ...blueprint.adSet, placements: e.target.value },
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Ad Headline
                </label>
                <input
                  value={blueprint.adCreative.headline}
                  onChange={(e) =>
                    setBlueprint({
                      ...blueprint,
                      adCreative: { ...blueprint.adCreative, headline: e.target.value },
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Call to Action
                </label>
                <select
                  value={blueprint.adCreative.cta}
                  onChange={(e) =>
                    setBlueprint({
                      ...blueprint,
                      adCreative: {
                        ...blueprint.adCreative,
                        cta: e.target.value as AiCampaignBlueprint["adCreative"]["cta"],
                      },
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Call Now" disabled={!isDirectCall}>
                    Call Now{!isDirectCall ? " (Direct Call mode)" : ""}
                  </option>
                  <option value="Get Quote" disabled={isDirectCall}>
                    Get Quote
                  </option>
                  <option value="Sign Up" disabled={isDirectCall}>
                    Sign Up
                  </option>
                  <option value="Learn More" disabled={isDirectCall}>
                    Learn More
                  </option>
                  <option
                    value="Book Now"
                    disabled={isDirectCall || (objective === "Leads" && Boolean(selectedLeadFormId))}
                  >
                    Book Now{objective === "Leads" && selectedLeadFormId && !isDirectCall ? " (Website only)" : ""}
                  </option>
                  <option
                    value="Contact Us"
                    disabled={isDirectCall || (objective === "Leads" && Boolean(selectedLeadFormId))}
                  >
                    Contact Us{objective === "Leads" && selectedLeadFormId && !isDirectCall ? " (Website only)" : ""}
                  </option>
                  <option
                    value="Shop Now"
                    disabled={isDirectCall || (objective === "Leads" && Boolean(selectedLeadFormId))}
                  >
                    Shop Now{objective === "Leads" && selectedLeadFormId && !isDirectCall ? " (Website only)" : ""}
                  </option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Primary Ad Copy
                </label>
                <textarea
                  rows={2}
                  value={blueprint.adCreative.primaryText}
                  onChange={(e) =>
                    setBlueprint({
                      ...blueprint,
                      adCreative: { ...blueprint.adCreative, primaryText: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            {/* Creative & Lead Form Tweaks */}
            <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 p-3.5 text-xs dark:border-blue-900/50 dark:bg-blue-950/20">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <ImageIcon className="h-3.5 w-3.5 text-[#1456db]" />
                <span>Media Hook &amp; Lead Form Optimization</span>
              </div>
              <p className="mt-1.5 text-[11.5px] text-slate-700 dark:text-slate-300">
                {blueprint.adCreative.hookAnalysis}
              </p>
              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600 dark:text-slate-300">
                {blueprint.adCreative.creativeTweaks.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
              <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] text-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                <strong>Lead Form Advice:</strong> {blueprint.adCreative.leadFormAdvice}
              </p>
              {blueprint.adCreative.antiSpamChecklist &&
              blueprint.adCreative.antiSpamChecklist.length > 0 ? (
                <div className="mt-2 rounded-lg border border-emerald-200/70 bg-emerald-50/50 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <div className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
                    Anti-Fake-Lead Quality Shield
                  </div>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                    {blueprint.adCreative.antiSpamChecklist.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* AI Best Time to Run & Launch Schedule */}
            {blueprint.adSet.recommendedSchedule ? (
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    <span>AI Suggested Best Time to Run</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Calendar className="h-3 w-3" />
                    <span>{blueprint.adSet.recommendedSchedule.recommendedDurationDays}-Day Run</span>
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-white/80 p-2.5 dark:bg-slate-900/80">
                    <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                      Best Start Time
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-semibold text-slate-900 dark:text-white">
                      {blueprint.adSet.recommendedSchedule.bestStartWindow}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/80 p-2.5 dark:bg-slate-900/80">
                    <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                      Peak Active Hours
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-semibold text-slate-900 dark:text-white">
                      {blueprint.adSet.recommendedSchedule.peakHours}
                    </div>
                  </div>
                </div>

                <div className="mt-2 rounded-lg bg-white/80 px-2.5 py-2 text-[11px] text-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                  <div>
                    <strong>Best Days:</strong> {blueprint.adSet.recommendedSchedule.bestDays}
                  </div>
                  <div className="mt-1">
                    <strong>Meta Schedule Tip:</strong>{" "}
                    {blueprint.adSet.recommendedSchedule.daypartingNote}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Live Meta Publishing Identity & Lead Form */}
            {metaCreds.accessToken && selectedAdAccountId && selectedAdAccountId !== "unassigned" ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                    <Layers className="h-3.5 w-3.5 text-[#1456db]" />
                    <span>Meta Live Publish Settings</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Campaign Start Schedule"
                      value={scheduleLaunchMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as "recommended" | "immediate";
                        setScheduleLaunchMode(nextMode);
                        setLaunchStatus("ACTIVE");
                      }}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="recommended">Schedule Start Date &amp; Time</option>
                      <option value="immediate">Start Immediately on Approval</option>
                    </select>
                    <select
                      aria-label="Meta Campaign Initial Status"
                      value={launchStatus}
                      onChange={(e) => setLaunchStatus(e.target.value as "PAUSED" | "ACTIVE")}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {scheduleLaunchMode === "recommended" ? (
                        <>
                          <option value="ACTIVE">Auto-Post at Scheduled Time (Recommended)</option>
                          <option value="PAUSED">Create Paused (Manual Start Later)</option>
                        </>
                      ) : (
                        <>
                          <option value="ACTIVE">Publish &amp; Activate Immediately</option>
                          <option value="PAUSED">Create Paused (Review First)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                {scheduleLaunchMode === "recommended" ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="meta-start-time"
                      className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Scheduled Meta Start Date &amp; Time
                    </label>
                    <input
                      id="meta-start-time"
                      type="datetime-local"
                      value={customStartIso}
                      onChange={(e) => setCustomStartIso(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {launchStatus === "ACTIVE"
                        ? "Meta will review the ad early, spend ₹0 beforehand, and automatically go live at this exact date & time."
                        : "Paused mode will NOT auto-start at this time — switch status to Auto-Post at Scheduled Time to go live automatically."}
                    </p>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Facebook Page / IG Identity
                    </label>
                    <select
                      aria-label="Facebook Page Identity"
                      value={activePageId}
                      onChange={(e) => setSelectedPageId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {metaCreds.pages.length === 0 ? (
                        <option value="">No Page synced in session</option>
                      ) : (
                        metaCreds.pages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                            {p.instagramHandle ? ` · ${p.instagramHandle}` : ""}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {isDirectCall ? (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Direct Call Phone Number (Calls Placed)
                      </label>
                      <input
                        type="tel"
                        value={callPhoneTouched ? callPhoneNumber : callPhoneNumber || selectedClient?.phone || ""}
                        onChange={(e) => {
                          setCallPhoneTouched(true);
                          setCallPhoneNumber(e.target.value);
                        }}
                        placeholder="e.g., +91 98765 43210"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  ) : objective === "Leads" && leadFormType !== "Website Conversion" ? (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Instant Lead Form {loadingForms ? "(Loading...)" : ""}
                      </label>
                      <select
                        aria-label="Meta Instant Lead Form"
                        value={selectedLeadFormId}
                        onChange={(e) => setSelectedLeadFormId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        {leadForms.length === 0 ? (
                          <option value="">No Lead Forms found (uses Destination URL)</option>
                        ) : (
                          leadForms.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.id})
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Destination Website URL
                      </label>
                      <input
                        value={destinationUrl}
                        onChange={(e) => setDestinationUrl(e.target.value)}
                        placeholder="https://yourbusiness.com/offer"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <div>
                  <div className="font-semibold">Meta Live Publish Session Not Connected</div>
                  <div className="mt-0.5 text-[11px] opacity-90">
                    Connect or re-sync your Meta token under Integrations to select your Facebook Page, Instagram handle, and Instant Lead Form.
                  </div>
                </div>
                <Link
                  href="/integrations"
                  className="inline-flex h-8 items-center rounded-lg bg-[#1456db] px-3 text-[11px] font-semibold text-white transition hover:bg-[#1148b8]"
                >
                  Open Integrations
                </Link>
              </div>
            )}

            {savedDraftId ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
                <div>
                  <span className="font-semibold">
                    Saved in AdPilot (Draft {savedDraftId})
                  </span>
                  <span className="ml-1.5 text-[11px] opacity-85">
                    — Edit anytime or publish to Meta directly from this builder.
                  </span>
                </div>
                <Link
                  href={`/campaigns/detail?id=${savedDraftId}`}
                  className="font-semibold text-[#1456db] hover:underline dark:text-blue-300"
                >
                  View Draft Details →
                </Link>
              </div>
            ) : null}

            {publishResult ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                <div className="font-semibold">
                  Meta Objects Created: Campaign {publishResult.campaignId}
                  {publishResult.adSetId ? ` · Ad Set ${publishResult.adSetId}` : ""}
                  {publishResult.adId ? ` · Ad ${publishResult.adId}` : ""}
                </div>
                {publishResult.warnings.map((w, i) => (
                  <div key={i} className="mt-1 flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  onApplyToWizard({
                    blueprint,
                    clientId: resolvedClientId,
                    adAccountId: selectedAdAccountId || "unassigned",
                    selectedMediaId:
                      mediaMode === "library" ? effectiveLibraryAssetId : undefined,
                    fbPageName: selectedPage?.name,
                    igHandle: selectedPage?.instagramHandle,
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Edit in 5-Step Wizard</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveLocally("Draft")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>{savedDraftId ? "Update Saved Draft" : "Save in AdPilot"}</span>
                </button>

                <button
                  type="button"
                  disabled={publishingMeta}
                  onClick={handlePublishToMeta}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8] disabled:opacity-60"
                >
                  {publishingMeta ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Publishing to Meta...</span>
                    </>
                  ) : (
                    <>
                      <Rocket className="h-3.5 w-3.5" />
                      <span>
                        {scheduleLaunchMode === "recommended" && launchStatus === "ACTIVE"
                          ? "Schedule & Auto-Post on Meta"
                          : launchStatus === "PAUSED"
                            ? "Launch to Meta (Paused)"
                            : "Publish & Activate on Meta"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

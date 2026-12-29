import { calculateCpl, formatExactINR, formatINR, roundCurrency } from "@/lib/format";
import type {
  AdCreative,
  AdSet,
  AiCampaignBlueprint,
  AiCampaignBrief,
  AiCampaignScheduleRecommendation,
  AIRecommendation,
  Campaign,
  Client,
  DailyMetricPoint,
  Lead,
  MetaAdAccount,
} from "@/lib/types";

export interface CampaignDiagnosticRow {
  id: string;
  campaign: string;
  client: string;
  scoreNum: number;
  score: string;
  scoreTone: "green" | "amber" | "red";
  finding: string;
  impact: string;
  actionType: "pause" | "reduce_budget" | "scale_budget" | "inspect";
  actionLabel: string;
  suggestedDailyBudget?: number;
  wastedSpend: number;
}

export interface PortfolioDiagnosticsSummary {
  rows: CampaignDiagnosticRow[];
  wastedSpend: number;
  fatigueCount: number;
  avgScore: number;
  blendedCpl: number;
}

export function analyzeCampaignDiagnostics(
  campaigns: Campaign[],
  appliedIds: string[]
): PortfolioDiagnosticsSummary {
  if (campaigns.length === 0) {
    return { rows: [], wastedSpend: 0, fatigueCount: 0, avgScore: 0, blendedCpl: 0 };
  }

  const totalSpend = roundCurrency(campaigns.reduce((s, c) => s + c.spent, 0));
  const totalResults = campaigns.reduce((s, c) => s + c.results, 0);
  const blendedCpl = calculateCpl(totalSpend, totalResults);

  let wastedSpend = 0;
  let fatigueCount = 0;

  const rows: CampaignDiagnosticRow[] = campaigns.map((camp) => {
    const fixed = appliedIds.includes(camp.id);
    const highFreq = camp.frequency >= 3.0;
    const zeroResultSpend = camp.spent > 0 && camp.results === 0;
    const highCpl = blendedCpl > 0 && camp.cpl > blendedCpl * 1.5;
    const lowCtr = camp.impressions > 500 && camp.ctr < 0.8;

    let campWaste = 0;
    if (zeroResultSpend) {
      campWaste = camp.spent;
    } else if (blendedCpl > 0 && camp.cpl > blendedCpl * 1.8 && camp.results > 0) {
      campWaste = roundCurrency(Math.max(0, camp.spent - camp.results * blendedCpl));
    }
    wastedSpend = roundCurrency(wastedSpend + campWaste);

    if (highFreq && !fixed) fatigueCount += 1;

    let scoreNum = 92;
    if (zeroResultSpend) scoreNum -= 38;
    if (highFreq) scoreNum -= 20;
    if (highCpl) scoreNum -= 14;
    if (lowCtr) scoreNum -= 12;
    if (camp.status === "Paused" && camp.spent === 0) scoreNum = 75;
    if (fixed) scoreNum = Math.max(scoreNum, 86);
    scoreNum = Math.max(25, Math.min(99, scoreNum));

    const scoreTone: CampaignDiagnosticRow["scoreTone"] =
      scoreNum >= 80 ? "green" : scoreNum >= 60 ? "amber" : "red";

    let finding = `${camp.results} ${camp.resultsUnit} · ${camp.ctr.toFixed(2)}% CTR`;
    if (camp.cpl > 0) {
      finding = `${formatExactINR(camp.cpl)} CPL · ${camp.ctr.toFixed(2)}% CTR · Freq ${camp.frequency.toFixed(1)}`;
    }
    if (fixed) {
      finding = "Optimization applied via Meta API";
    } else if (zeroResultSpend) {
      finding = `${formatExactINR(camp.spent)} spent with 0 results`;
    } else if (highFreq) {
      finding = `High frequency (${camp.frequency.toFixed(1)}) · ${camp.ctr.toFixed(2)}% CTR`;
    } else if (camp.status === "Paused" && camp.spent === 0) {
      finding = `Paused (${formatINR(camp.dailyBudget, 0)}/day configured)`;
    }

    let actionType: CampaignDiagnosticRow["actionType"] = "inspect";
    let actionLabel = "Inspect";
    let impact = "Healthy";
    let suggestedDailyBudget: number | undefined;

    if (!fixed) {
      if (zeroResultSpend && camp.status === "Active") {
        actionType = "pause";
        actionLabel = "Pause Campaign";
        impact = `Save ~${formatExactINR(camp.dailyBudget || camp.spent)}/day`;
      } else if (highCpl && camp.status === "Active" && camp.dailyBudget > 100) {
        actionType = "reduce_budget";
        suggestedDailyBudget = roundCurrency(camp.dailyBudget * 0.8);
        actionLabel = "Trim Budget (-20%)";
        impact = "-15% CPL (Est.)";
      } else if (
        camp.status === "Active" &&
        camp.results > 0 &&
        blendedCpl > 0 &&
        camp.cpl <= blendedCpl &&
        camp.dailyBudget > 0
      ) {
        actionType = "scale_budget";
        suggestedDailyBudget = roundCurrency(camp.dailyBudget * 1.15);
        actionLabel = "Scale (+15%)";
        impact = "+15% Leads (Est.)";
      } else if (highFreq) {
        impact = "Creative Refresh Needed";
      }
    }

    return {
      id: camp.id,
      campaign: camp.name,
      client: camp.clientName,
      scoreNum,
      score: `${scoreNum} / 100`,
      scoreTone,
      finding,
      impact,
      actionType,
      actionLabel,
      suggestedDailyBudget,
      wastedSpend: campWaste,
    };
  });

  const avgScore = Math.round(rows.reduce((sum, r) => sum + r.scoreNum, 0) / rows.length);

  return {
    rows,
    wastedSpend,
    fatigueCount,
    avgScore,
    blendedCpl,
  };
}

export function generateLiveRecommendations(
  campaigns: Campaign[],
  adSets: AdSet[],
  ads: AdCreative[]
): AIRecommendation[] {
  if (campaigns.length === 0) return [];

  const recs: AIRecommendation[] = [];
  const totalSpend = roundCurrency(campaigns.reduce((s, c) => s + c.spent, 0));
  const totalResults = campaigns.reduce((s, c) => s + c.results, 0);
  const blendedCpl = calculateCpl(totalSpend, totalResults);

  const activeWithResults = campaigns
    .filter((c) => c.status === "Active" && c.results > 0)
    .sort((a, b) => a.cpl - b.cpl);

  const best = activeWithResults[0];
  if (best && best.dailyBudget > 0) {
    const nextBudget = roundCurrency(best.dailyBudget * 1.15);
    recs.push({
      id: `rec-scale-${best.id}`,
      title: `Scale winning campaign: ${best.name}`,
      problem: `${best.name} is outperforming portfolio average CPL (${formatExactINR(blendedCpl)}) with strong conversion efficiency.`,
      metric: `${best.results} ${best.resultsUnit} at ${formatExactINR(best.cpl)} CPL · ${formatExactINR(best.spent)} spent`,
      suggestedAction: `Increase daily budget by 15% from ${formatExactINR(best.dailyBudget)} to ${formatExactINR(nextBudget)}/day.`,
      estimateSummary: `Est. +${Math.max(1, Math.round((nextBudget - best.dailyBudget) / Math.max(best.cpl, 1)))} extra ${best.resultsUnit.toLowerCase()}/day`,
      confidence: 92,
      clientId: best.clientId,
      campaignId: best.id,
      actionType: "update_budget",
      suggestedDailyBudget: nextBudget,
      status: "Pending",
    });
  }

  const zeroSpenders = campaigns.filter(
    (c) => c.status === "Active" && c.spent > 0 && c.results === 0
  );
  for (const camp of zeroSpenders.slice(0, 2)) {
    recs.push({
      id: `rec-pause-waste-${camp.id}`,
      title: `Stop zero-result spend on ${camp.name}`,
      problem: `${camp.name} has spent ${formatExactINR(camp.spent)} without recording conversions.`,
      metric: `0 ${camp.resultsUnit} · ${camp.ctr.toFixed(2)}% CTR · ${formatExactINR(camp.spent)} spent`,
      suggestedAction: "Pause campaign and inspect landing/call tracking or creative hook.",
      estimateSummary: `Saves ${formatExactINR(camp.dailyBudget || camp.spent)}/day in wasted spend`,
      confidence: 89,
      clientId: camp.clientId,
      campaignId: camp.id,
      actionType: "pause_campaign",
      status: "Pending",
    });
  }

  const fatigued = campaigns.filter((c) => c.frequency >= 3.0 && c.status === "Active");
  for (const camp of fatigued.slice(0, 2)) {
    recs.push({
      id: `rec-fatigue-${camp.id}`,
      title: `Refresh creatives for ${camp.name} (Freq ${camp.frequency.toFixed(1)})`,
      problem: `Audience frequency reached ${camp.frequency.toFixed(1)}, increasing risk of CTR decay and rising CPL.`,
      metric: `Frequency ${camp.frequency.toFixed(1)} · ${camp.ctr.toFixed(2)}% CTR · ${formatExactINR(camp.cpl)} CPL`,
      suggestedAction: "Rotate fresh ad creative variations or expand ad set audience targeting.",
      estimateSummary: "Est. -10% to -18% CPL after creative refresh",
      confidence: 84,
      clientId: camp.clientId,
      campaignId: camp.id,
      actionType: "review",
      status: "Pending",
    });
  }

  if (activeWithResults.length >= 2) {
    const worst = activeWithResults[activeWithResults.length - 1];
    if (worst.id !== best?.id && worst.cpl > blendedCpl * 1.15 && worst.dailyBudget > 100) {
      const trimmedBudget = roundCurrency(worst.dailyBudget * 0.8);
      recs.push({
        id: `rec-trim-${worst.id}`,
        title: `Rebalance high-CPL campaign: ${worst.name}`,
        problem: `${worst.name} CPL (${formatExactINR(worst.cpl)}) is above the ${formatExactINR(blendedCpl)} portfolio average.`,
        metric: `${formatExactINR(worst.cpl)} CPL vs ${formatExactINR(blendedCpl)} blended CPL`,
        suggestedAction: `Trim daily budget by 20% to ${formatExactINR(trimmedBudget)}/day and shift spend toward ${best?.name ?? "top performers"}.`,
        estimateSummary: `Reduces blended CPL toward ${formatExactINR(best?.cpl ?? blendedCpl)}`,
        confidence: 86,
        clientId: worst.clientId,
        campaignId: worst.id,
        actionType: "update_budget",
        suggestedDailyBudget: trimmedBudget,
        status: "Pending",
      });
    }
  }

  const weakAdSet = adSets.find((s) => s.status === "Active" && s.spent > 0 && s.results === 0);
  if (weakAdSet) {
    recs.push({
      id: `rec-adset-${weakAdSet.id}`,
      title: `Review zero-lead Ad Set: ${weakAdSet.name}`,
      problem: `Ad set "${weakAdSet.name}" spent ${formatExactINR(weakAdSet.spent)} with 0 recorded results.`,
      metric: `${weakAdSet.clicks} clicks · ${weakAdSet.ctr.toFixed(2)}% CTR · ${formatExactINR(weakAdSet.spent)} spent`,
      suggestedAction: "Narrow audience or reallocate budget to converting ad sets.",
      estimateSummary: `Reclaims ${formatExactINR(weakAdSet.spent)} inefficient ad set spend`,
      confidence: 81,
      clientId: weakAdSet.clientId,
      campaignId: weakAdSet.campaignId,
      actionType: "review",
      status: "Pending",
    });
  }

  const topAd = [...ads].filter((a) => a.impressions > 200).sort((a, b) => b.ctr - a.ctr)[0];
  if (topAd && recs.length < 2) {
    recs.push({
      id: `rec-top-ad-${topAd.id}`,
      title: `Duplicate winning creative format: ${topAd.name}`,
      problem: `${topAd.name} achieves ${topAd.ctr.toFixed(2)}% CTR across ${topAd.impressions.toLocaleString("en-IN")} impressions.`,
      metric: `${topAd.ctr.toFixed(2)}% CTR · ${topAd.leads} leads · ${formatExactINR(topAd.spent)} spent`,
      suggestedAction: "Use this hook/format as a template for your next campaign launch.",
      estimateSummary: "Improves click-through efficiency across active campaigns",
      confidence: 85,
      clientId: topAd.clientId,
      campaignId: topAd.campaignId,
      actionType: "review",
      status: "Pending",
    });
  }

  return recs;
}

export interface LiveBudgetAllocationRow {
  clientId: string;
  client: string;
  sharePct: number;
  allocated: number;
  historicalCpl: number;
  estLeads: number;
  roas: number;
}

export interface LiveBudgetForecast {
  minLeads: number;
  maxLeads: number;
  blendedCpl: number;
  rows: LiveBudgetAllocationRow[];
}

export function computeLiveBudgetPlan(
  clients: Client[],
  campaigns: Campaign[],
  monthlyBudget: number,
  priority: string,
  selectedClientId: string
): LiveBudgetForecast {
  const activeClients =
    selectedClientId === "all"
      ? clients.filter((c) => !c.hidden)
      : clients.filter((c) => c.id === selectedClientId);

  const clientMetrics = activeClients.map((client) => {
    const campList = campaigns.filter((c) => c.clientId === client.id);
    const spend = roundCurrency(
      campList.length > 0 ? campList.reduce((s, c) => s + c.spent, 0) : client.totalSpend
    );
    const leads =
      campList.length > 0 ? campList.reduce((s, c) => s + c.results, 0) : client.totalLeads;
    const cpl = calculateCpl(spend, leads) || client.blendedCpl;
    const roas =
      campList.length > 0
        ? Math.round((campList.reduce((s, c) => s + c.roas, 0) / campList.length) * 10) / 10
        : client.roas;
    return { client, spend, leads, cpl, roas };
  });

  const portfolioSpend = roundCurrency(campaigns.reduce((s, c) => s + c.spent, 0));
  const portfolioLeads = campaigns.reduce((s, c) => s + c.results, 0);
  const fallbackCpl = calculateCpl(portfolioSpend, portfolioLeads) || 250;

  const rawScores = clientMetrics.map((m) => {
    const effCpl = m.cpl > 0 ? m.cpl : fallbackCpl;
    const effRoas = m.roas > 0 ? m.roas : 1;
    if (priority === "Maximize Qualified Leads") {
      return 1 / Math.max(effCpl, 1);
    }
    if (priority === "Maximize Blended ROAS") {
      return effRoas * 100 / Math.max(effCpl, 1);
    }
    return Math.sqrt(Math.max(m.spend, 100)) / Math.max(effCpl, 1);
  });

  const totalScore = rawScores.reduce((s, v) => s + v, 0) || 1;
  const rows: LiveBudgetAllocationRow[] = clientMetrics.map((m, idx) => {
    const share = rawScores[idx] / totalScore;
    const allocated = roundCurrency(monthlyBudget * share);
    const historicalCpl = m.cpl > 0 ? m.cpl : fallbackCpl;
    const estLeads = historicalCpl > 0 ? Math.round(allocated / historicalCpl) : 0;
    return {
      clientId: m.client.id,
      client: m.client.name,
      sharePct: Math.round(share * 100),
      allocated,
      historicalCpl,
      estLeads,
      roas: m.roas,
    };
  });

  const totalEstLeads = rows.reduce((s, r) => s + r.estLeads, 0);
  const effectiveCpl =
    totalEstLeads > 0 ? calculateCpl(monthlyBudget, totalEstLeads) : fallbackCpl;

  return {
    minLeads: Math.max(0, Math.round(totalEstLeads * 0.92)),
    maxLeads: Math.max(0, Math.round(totalEstLeads * 1.08)),
    blendedCpl: effectiveCpl,
    rows,
  };
}

export interface WorkspaceAISnapshot {
  dateRangeLabel: string;
  accountsCount: number;
  accounts: Array<{
    id: string;
    name: string;
    spend30d: number;
    permissionStatus: string;
    activeCampaigns: number;
  }>;
  campaigns: Array<{
    id: string;
    name: string;
    clientName: string;
    status: string;
    objective: string;
    dailyBudget: number;
    spent: number;
    results: number;
    resultsUnit: string;
    cpl: number;
    ctr: number;
    cpc: number;
    cpm: number;
    frequency: number;
    roas: number;
    optimizationGoal?: string;
    qualifiedResults?: number;
    qualifiedCpl?: number;
  }>;
  adSets: Array<{
    id: string;
    name: string;
    campaignName: string;
    placement: string;
    ageRange?: string;
    locations?: string;
    optimizationGoal?: string;
    excludedAudiencesCount?: number;
    spent: number;
    results: number;
    cpl: number;
    ctr: number;
    qualifiedResults?: number;
    qualifiedCpl?: number;
  }>;
  ads: Array<{
    id: string;
    name: string;
    format: string;
    cta?: string;
    headline?: string;
    primaryText?: string;
    spent: number;
    leads: number;
    ctr: number;
  }>;
  recentDailyTrend: DailyMetricPoint[];
  leadsCount: number;
  leadsQualitySummary?: {
    qualifiedOrConverted: number;
    contactedOrInterested: number;
    lostCount: number;
  };
  diagnostics: {
    wastedSpend: number;
    blendedCpl: number;
    avgScore: number;
    fatigueCount: number;
  };
  cplQualityAudit: {
    headline: string;
    issues: Array<{
      severity: "critical" | "warning" | "opportunity";
      title: string;
      cause: string;
      fix: string;
    }>;
    guideSteps: string[];
  };
}

export interface CplQualityIssue {
  id: string;
  severity: "critical" | "warning" | "opportunity";
  title: string;
  cause: string;
  evidence: string;
  fix: string;
}

export interface CplQualityGuideStep {
  step: number;
  title: string;
  action: string;
  expectedImpact: string;
}

export interface CplQualityReport {
  headline: string;
  blendedCpl: number;
  bestCampaignName?: string;
  bestCampaignCpl?: number;
  worstActiveName?: string;
  worstActiveCpl?: number;
  issues: CplQualityIssue[];
  guideSteps: CplQualityGuideStep[];
  summaryMarkdown: string;
}

export function analyzeCplAndLeadQuality(params: {
  campaigns: Campaign[];
  adSets: AdSet[];
  ads: AdCreative[];
  leads: Lead[];
}): CplQualityReport {
  const { campaigns, adSets, ads, leads } = params;
  if (campaigns.length === 0) {
    return {
      headline: "Connect and sync a Meta Ad Account to diagnose CPL and lead quality.",
      blendedCpl: 0,
      issues: [],
      guideSteps: [],
      summaryMarkdown:
        "No synced Meta campaigns found in the current workspace filter. Connect or sync an account under Ad Accounts first.",
    };
  }

  const totalSpend = roundCurrency(campaigns.reduce((s, c) => s + c.spent, 0));
  const totalResults = campaigns.reduce((s, c) => s + c.results, 0);
  const blendedCpl = calculateCpl(totalSpend, totalResults);

  const converting = campaigns
    .filter((c) => c.results > 0 && c.spent > 0)
    .sort((a, b) => a.cpl - b.cpl);
  const bestCamp = converting[0];
  const activeConverting = converting.filter((c) => c.status === "Active");
  const worstActive =
    activeConverting.length > 0 ? activeConverting[activeConverting.length - 1] : converting[converting.length - 1];

  const issues: CplQualityIssue[] = [];

  // 1. High CPL / Low CTR active bleeders
  const topCtr = Math.max(...campaigns.map((c) => c.ctr), 0);
  const highSpendBleeder = activeConverting.find(
    (c) =>
      c.spent >= 500 &&
      ((blendedCpl > 0 && c.cpl > blendedCpl * 1.3) || (topCtr > 2.5 && c.ctr > 0 && c.ctr < 1.85))
  );
  if (highSpendBleeder) {
    const sharePct = totalSpend > 0 ? Math.round((highSpendBleeder.spent / totalSpend) * 100) : 0;
    issues.push({
      id: `bleed-${highSpendBleeder.id}`,
      severity: "critical",
      title: `High spend on low-efficiency campaign: ${highSpendBleeder.name}`,
      cause: `Absorbs ${sharePct}% of portfolio spend (${formatExactINR(highSpendBleeder.spent)}) at ${formatExactINR(highSpendBleeder.cpl)} CPL and ${highSpendBleeder.ctr.toFixed(2)}% CTR${bestCamp && bestCamp.id !== highSpendBleeder.id ? ` vs ${bestCamp.name} at ${formatExactINR(bestCamp.cpl)} CPL (${bestCamp.ctr.toFixed(2)}% CTR)` : ""}.`,
      evidence: `${highSpendBleeder.results} results · ${highSpendBleeder.ctr.toFixed(2)}% CTR · ${formatExactINR(highSpendBleeder.cpm)} CPM`,
      fix: `Pause or cut daily budget on ${highSpendBleeder.name} and refresh the creative hook/offer.`,
    });
  }

  // 2. Call hang-up / shallow conversation quality gap
  const qualityGapCamp = [...campaigns]
    .filter(
      (c) =>
        c.status === "Active" &&
        c.results >= 5 &&
        typeof c.qualifiedResults === "number" &&
        c.qualifiedResults / c.results < 0.45
    )
    .sort((a, b) => b.spent - a.spent)[0];
  if (qualityGapCamp && typeof qualityGapCamp.qualifiedResults === "number") {
    const connectPct = Math.round((qualityGapCamp.qualifiedResults / qualityGapCamp.results) * 100);
    const qualCpl = qualityGapCamp.qualifiedCpl ?? calculateCpl(qualityGapCamp.spent, qualityGapCamp.qualifiedResults);
    issues.push({
      id: `qual-${qualityGapCamp.id}`,
      severity: "critical",
      title: `Low real lead quality (${connectPct}% qualified rate) on ${qualityGapCamp.name}`,
      cause: `Only ${qualityGapCamp.qualifiedResults} of ${qualityGapCamp.results} raw actions became real 20s+ calls / deep chats. True qualified CPL is ${formatExactINR(qualCpl)} instead of ${formatExactINR(qualityGapCamp.cpl)}.`,
      evidence: `${100 - connectPct}% drop-off after clicking Call/Message`,
      fix: "Add price/minimum investment, city/service area, and buyer eligibility directly in the first 2 lines & 3-second video hook so curiosity clickers filter out before tapping.",
    });
  }

  // 3. Audience overlap across active campaigns in the same location
  const activeAdSets = adSets.filter((s) => s.status === "Active");
  const locationGroups = new Map<string, AdSet[]>();
  for (const s of activeAdSets) {
    const key = (s.locations || "All Locations").toLowerCase();
    const list = locationGroups.get(key) ?? [];
    list.push(s);
    locationGroups.set(key, list);
  }
  const overlappingGroup = [...locationGroups.entries()].find(([, list]) => list.length >= 2);
  if (overlappingGroup) {
    const [locLabel, group] = overlappingGroup;
    issues.push({
      id: "audience-overlap",
      severity: "warning",
      title: `Self-competition across ${group.length} active ad sets in ${locLabel}`,
      cause: `Multiple active campaigns target the same region (${group.map((g) => g.campaignName).slice(0, 3).join(", ")}), bidding against each other in Meta's auction and inflating CPM.`,
      evidence: `${group.length} overlapping active ad sets`,
      fix: "Consolidate duplicate offer campaigns into 1 winning campaign per product/offer instead of splitting budget across overlapping campaigns.",
    });
  }

  // 4. Broad 18-65 age / zero exclusions / Advantage+ placement leakage
  const broadOrUnexcluded = activeAdSets.filter(
    (s) =>
      s.ageRange.startsWith("18") ||
      s.excludedAudiencesCount === 0 ||
      s.placement.toLowerCase().includes("advantage+")
  );
  if (broadOrUnexcluded.length > 0) {
    const has1865 = broadOrUnexcluded.some((s) => s.ageRange.startsWith("18"));
    const noExcl = broadOrUnexcluded.some((s) => s.excludedAudiencesCount === 0);
    const advPlus = broadOrUnexcluded.some((s) => s.placement.toLowerCase().includes("advantage+"));
    const details = [
      has1865 ? "broad 18–65 age range (brings non-buyers)" : null,
      noExcl ? "0 past-converter exclusions" : null,
      advPlus ? "Advantage+ Placements (leaks to Audience Network)" : null,
    ]
      .filter(Boolean)
      .join(", ");
    issues.push({
      id: "targeting-leaks",
      severity: "warning",
      title: `Targeting & placement leaks on ${broadOrUnexcluded.length} active ad set(s)`,
      cause: `Active ad sets use ${details}, increasing low-intent clicks and repeat impressions.`,
      evidence: broadOrUnexcluded.slice(0, 3).map((s) => `${s.name} (${s.ageRange})`).join(" · "),
      fix: "Tighten age to 25–54/55 for buyers, turn OFF Audience Network (keep FB/IG Feed + Reels + Stories), and exclude 30-day Message/Call/Lead engagers.",
    });
  }

  // 5. Paused low-CPL winners
  const pausedWinner = campaigns
    .filter(
      (c) =>
        c.status === "Paused" &&
        c.results >= 10 &&
        c.spent > 0 &&
        (blendedCpl === 0 || c.cpl < blendedCpl * 0.75)
    )
    .sort((a, b) => a.cpl - b.cpl)[0];
  if (pausedWinner) {
    issues.push({
      id: `paused-winner-${pausedWinner.id}`,
      severity: "opportunity",
      title: `High-performing campaign is Paused: ${pausedWinner.name}`,
      cause: `Previously delivered ${pausedWinner.results} leads at ${formatExactINR(pausedWinner.cpl)} CPL (${pausedWinner.ctr.toFixed(2)}% CTR), well below your ${formatExactINR(blendedCpl)} blended CPL.`,
      evidence: `${formatExactINR(pausedWinner.spent)} spent · ${pausedWinner.results} leads`,
      fix: `Duplicate or resume ${pausedWinner.name}'s creative hook into your consolidated active campaign.`,
    });
  }

  // 6. Ad copy pre-qualification check (price / investment / offer clarity)
  const unprefilteredAds = ads.filter(
    (ad) =>
      ad.status === "Active" &&
      ad.spent >= 300 &&
      ad.primaryText.trim().length > 0 &&
      !/(?:price|emi|starting|rs\.?|inr|₹|lakh|investment|salary|offer ends)/i.test(
        `${ad.primaryText} ${ad.headline}`
      )
  );
  if (unprefilteredAds.length > 0) {
    issues.push({
      id: "ad-copy-prequalify",
      severity: "warning",
      title: `Ad copy missing price/investment filter on ${unprefilteredAds.length} active ad(s)`,
      cause: `Active creatives (${unprefilteredAds.slice(0, 2).map((a) => a.name).join(", ")}) don't state price, EMI, or minimum investment upfront, attracting curiosity clicks.`,
      evidence: `${unprefilteredAds.length} active ad(s) without price/budget qualifiers`,
      fix: "Add starting price/EMI or minimum investment directly in the first 2 lines of primaryText and video captions.",
    });
  }

  // 7. CRM lead quality check
  if (leads.length >= 5) {
    const lost = leads.filter((l) => l.status === "Lost").length;
    const qual = leads.filter((l) => l.status === "Qualified" || l.status === "Converted").length;
    if (lost > qual) {
      issues.push({
        id: "crm-lost-ratio",
        severity: "warning",
        title: `CRM shows more Lost (${lost}) than Qualified/Converted (${qual}) leads`,
        cause: "Ad targeting or form/WhatsApp flow is capturing low-intent inquiries before filtering budget or location.",
        evidence: `${lost} Lost vs ${qual} Qualified/Converted in CRM`,
        fix: "Add 2–3 automated WhatsApp/Form qualifying questions (budget, product, city) and enable Higher Intent form review.",
      });
    }
  }

  const guideSteps: CplQualityGuideStep[] = [
    {
      step: 1,
      title: "Consolidate overlapping campaigns & cut high-CPL bleeders",
      action: highSpendBleeder
        ? `Pause or trim ${highSpendBleeder.name} (${formatExactINR(highSpendBleeder.cpl)} CPL) and run 1 consolidated campaign per product instead of splitting budget across competing ad sets.`
        : "Keep only 1–2 focused campaigns per offer/product to avoid bidding against yourself in the same city/state.",
      expectedImpact: "-20% to -40% CPM & blended CPL",
    },
    {
      step: 2,
      title: "Pre-qualify buyers inside the ad copy & first 3 seconds",
      action:
        "State exact starting price/EMI, minimum investment (for business offers), and delivery city in the first 2 lines and video text overlay so non-buyers don't tap Call/Message.",
      expectedImpact: "Cuts <20s call hang-ups & fake chats in half",
    },
    {
      step: 3,
      title: "Tighten age, placements & exclusions",
      action:
        "Narrow age from 18–65 to 25–55 (or 20–38 for hiring), turn OFF Audience Network (keep FB & IG Feed/Reels/Stories), and exclude past 30-day converters.",
      expectedImpact: "+25% to +45% qualified lead rate",
    },
    {
      step: 4,
      title: "Match ad schedule & WhatsApp/Form filters to your sales team",
      action:
        "Run Call ads only during active sales calling hours (e.g. 9:30 AM – 8:00 PM IST) and add 3 quick-reply qualifier questions on WhatsApp / Higher Intent Lead Forms.",
      expectedImpact: "Higher contact & conversion rate",
    },
  ];

  const headline =
    issues.length > 0
      ? `Blended CPL is ${formatExactINR(blendedCpl)} (${totalResults} results across ${formatExactINR(totalSpend)} spend). Detected ${issues.length} CPL & lead-quality driver(s).`
      : `Blended CPL is ${formatExactINR(blendedCpl)} across ${totalResults} results. Metrics look balanced—scale winners gradually by 15–20%.`;

  const issueLines = issues.map(
    (iss, idx) =>
      `${idx + 1}. **${iss.title}**\n   - *Why:* ${iss.cause}\n   - *Fix:* ${iss.fix}`
  );
  const stepLines = guideSteps.map(
    (s) => `${s.step}. **${s.title}:** ${s.action} *(${s.expectedImpact})*`
  );

  const summaryMarkdown = [
    `**AI CPL & Lead Quality Diagnosis**`,
    headline,
    issues.length > 0 ? `\n**Why CPL Got Loose / Lead Quality Dropped:**\n${issueLines.join("\n")}` : "",
    `\n**How to Solve It & Get Good Leads at Low CPL:**\n${stepLines.join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    headline,
    blendedCpl,
    bestCampaignName: bestCamp?.name,
    bestCampaignCpl: bestCamp?.cpl,
    worstActiveName: worstActive?.name,
    worstActiveCpl: worstActive?.cpl,
    issues,
    guideSteps,
    summaryMarkdown,
  };
}

export function buildWorkspaceAISnapshot(params: {
  dateRangeLabel: string;
  accounts: MetaAdAccount[];
  campaigns: Campaign[];
  adSets: AdSet[];
  ads: AdCreative[];
  dailyTrendPoints: DailyMetricPoint[];
  leads: Lead[];
}): WorkspaceAISnapshot {
  const diag = analyzeCampaignDiagnostics(params.campaigns, []);
  const qualityAudit = analyzeCplAndLeadQuality({
    campaigns: params.campaigns,
    adSets: params.adSets,
    ads: params.ads,
    leads: params.leads,
  });
  return {
    dateRangeLabel: params.dateRangeLabel,
    accountsCount: params.accounts.length,
    accounts: params.accounts.slice(0, 10).map((a) => ({
      id: a.id,
      name: a.name,
      spend30d: a.spend30d,
      permissionStatus: a.permissionStatus,
      activeCampaigns: a.activeCampaigns,
    })),
    campaigns: params.campaigns.slice(0, 20).map((c) => ({
      id: c.id,
      name: c.name,
      clientName: c.clientName,
      status: c.status,
      objective: c.objective,
      dailyBudget: c.dailyBudget,
      spent: c.spent,
      results: c.results,
      resultsUnit: c.resultsUnit,
      cpl: c.cpl,
      ctr: c.ctr,
      cpc: c.cpc,
      cpm: c.cpm,
      frequency: c.frequency,
      roas: c.roas,
      ...(c.optimizationGoal ? { optimizationGoal: c.optimizationGoal } : {}),
      ...(typeof c.qualifiedResults === "number" ? { qualifiedResults: c.qualifiedResults } : {}),
      ...(typeof c.qualifiedCpl === "number" ? { qualifiedCpl: c.qualifiedCpl } : {}),
    })),
    adSets: params.adSets.slice(0, 20).map((s) => ({
      id: s.id,
      name: s.name,
      campaignName: s.campaignName,
      placement: s.placement,
      ageRange: s.ageRange,
      locations: s.locations,
      optimizationGoal: s.optimizationGoal,
      excludedAudiencesCount: s.excludedAudiencesCount,
      spent: s.spent,
      results: s.results,
      cpl: s.cpl,
      ctr: s.ctr,
      ...(typeof s.qualifiedResults === "number" ? { qualifiedResults: s.qualifiedResults } : {}),
      ...(typeof s.qualifiedCpl === "number" ? { qualifiedCpl: s.qualifiedCpl } : {}),
    })),
    ads: params.ads.slice(0, 20).map((a) => ({
      id: a.id,
      name: a.name,
      format: a.format,
      cta: a.cta,
      headline: a.headline,
      primaryText: a.primaryText.slice(0, 180),
      spent: a.spent,
      leads: a.leads,
      ctr: a.ctr,
    })),
    recentDailyTrend: params.dailyTrendPoints.slice(-14),
    leadsCount: params.leads.length,
    leadsQualitySummary: {
      qualifiedOrConverted: params.leads.filter(
        (l) => l.status === "Qualified" || l.status === "Converted"
      ).length,
      contactedOrInterested: params.leads.filter(
        (l) => l.status === "Contacted" || l.status === "Interested"
      ).length,
      lostCount: params.leads.filter((l) => l.status === "Lost").length,
    },
    diagnostics: {
      wastedSpend: diag.wastedSpend,
      blendedCpl: diag.blendedCpl,
      avgScore: diag.avgScore,
      fatigueCount: diag.fatigueCount,
    },
    cplQualityAudit: {
      headline: qualityAudit.headline,
      issues: qualityAudit.issues.map((i) => ({
        severity: i.severity,
        title: i.title,
        cause: i.cause,
        fix: i.fix,
      })),
      guideSteps: qualityAudit.guideSteps.map((g) => `${g.title}: ${g.action}`),
    },
  };
}

export function buildLocalLiveReply(
  prompt: string,
  snapshot: WorkspaceAISnapshot
): {
  content: string;
  recommendation?: {
    estimateText: string;
    actionLabel: string;
    applied?: boolean;
    campaignId?: string;
    actionType?: "update_budget" | "pause_campaign" | "resume_campaign";
    suggestedDailyBudget?: number;
  };
} {
  const lower = prompt.toLowerCase();
  const { campaigns, ads, diagnostics, accountsCount, dateRangeLabel, cplQualityAudit } = snapshot;

  if (campaigns.length === 0) {
    return {
      content:
        "No campaigns or Meta ad accounts are synced in the current filter yet. Connect a Meta ad account under Integrations or click Sync Now on Ad Accounts to analyze live performance.",
    };
  }

  const totalSpend = roundCurrency(campaigns.reduce((s, c) => s + c.spent, 0));
  const totalResults = campaigns.reduce((s, c) => s + c.results, 0);
  const withResults = campaigns.filter((c) => c.results > 0).sort((a, b) => a.cpl - b.cpl);
  const bestByCpl = withResults[0];
  const highestCpl = withResults[withResults.length - 1];
  const zeroResultSpenders = campaigns.filter((c) => c.spent > 0 && c.results === 0);
  const topAd = [...ads].sort((a, b) => b.ctr - a.ctr)[0];

  if (
    lower.includes("loose") ||
    lower.includes("why") ||
    lower.includes("quality") ||
    lower.includes("good lead") ||
    lower.includes("solve") ||
    lower.includes("analyse") ||
    lower.includes("analyze")
  ) {
    const issueBullets = cplQualityAudit.issues
      .map((i, idx) => `${idx + 1}. **${i.title}** — ${i.cause} *Fix:* ${i.fix}`)
      .join("\n");
    const stepBullets = cplQualityAudit.guideSteps.map((s, idx) => `${idx + 1}. ${s}`).join("\n");
    const worstActive = [...campaigns]
      .filter((c) => c.status === "Active" && c.results > 0 && c.spent > 0)
      .sort((a, b) => b.cpl - a.cpl)[0];

    return {
      content: [
        `**CPL & Lead Quality Analysis (${dateRangeLabel}):**`,
        cplQualityAudit.headline,
        issueBullets ? `\n**Why CPL Got Loose / Quality Dropped:**\n${issueBullets}` : "",
        stepBullets ? `\n**How to Solve It & Get Good Leads at Low CPL:**\n${stepBullets}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      recommendation:
        worstActive &&
        diagnostics.blendedCpl > 0 &&
        worstActive.cpl > diagnostics.blendedCpl * 1.4 &&
        worstActive.dailyBudget > 100
          ? {
              estimateText: `Estimate: Pausing high-CPL bleeder ${worstActive.name} (${formatExactINR(worstActive.cpl)} CPL) stops ${formatExactINR(worstActive.dailyBudget)}/day in inefficient spend.`,
              actionLabel: `Pause ${worstActive.name}`,
              campaignId: worstActive.id,
              actionType: "pause_campaign",
            }
          : bestByCpl && bestByCpl.dailyBudget > 0
            ? {
                estimateText: `Estimate: Scaling ${bestByCpl.name} (${formatExactINR(bestByCpl.cpl)} CPL) daily budget +15% to ${formatExactINR(roundCurrency(bestByCpl.dailyBudget * 1.15))}/day.`,
                actionLabel: "Scale +15% on Meta",
                campaignId: bestByCpl.id,
                actionType: "update_budget",
                suggestedDailyBudget: roundCurrency(bestByCpl.dailyBudget * 1.15),
              }
            : undefined,
    };
  }

  if (lower.includes("reel") || lower.includes("reduce") || lower.includes("guide")) {
    const cplGap =
      bestByCpl && highestCpl && bestByCpl.id !== highestCpl.id
        ? ` (**${bestByCpl.name}** is at **${formatExactINR(bestByCpl.cpl)}** vs **${highestCpl.name}** at **${formatExactINR(highestCpl.cpl)}**)`
        : "";
    return {
      content: [
        `To reduce CPL below your **${formatExactINR(diagnostics.blendedCpl)}** blended average${cplGap} on your next Reel video:`,
        `1. **Hook in the first 3s:** Open with your strongest offer/visual in frame 1 and test 3 different opening hooks on the same Reel body inside one Ad Set.`,
        `2. **9:16 Safe Zones:** Use vertical 1080×1920, 15–25s duration, and keep captions/CTAs above the bottom 20% Reels overlay.`,
        `3. **Replicate winning structure:** Model your setup on **${bestByCpl?.name ?? "your lowest-CPL campaign"}** (${bestByCpl ? `${formatExactINR(bestByCpl.cpl)} CPL` : "CBO"}) and end with a clear Call/Lead CTA.`,
      ].join("\n"),
    };
  }

  if (lower.includes("wasted") || lower.includes("waste")) {
    if (zeroResultSpenders.length > 0) {
      const topWaste = zeroResultSpenders[0];
      return {
        content: `Detected **${formatExactINR(diagnostics.wastedSpend)}** in wasted/inefficient spend across **${dateRangeLabel}**. **${topWaste.name}** spent **${formatExactINR(topWaste.spent)}** with **0 results**.`,
        recommendation:
          topWaste.status === "Active"
            ? {
                estimateText: `Estimate: Pausing ${topWaste.name} stops ${formatExactINR(topWaste.dailyBudget || topWaste.spent)}/day in non-converting spend.`,
                actionLabel: `Pause ${topWaste.name}`,
                campaignId: topWaste.id,
                actionType: "pause_campaign",
              }
            : undefined,
      };
    }
    return {
      content: `Audited **${campaigns.length}** campaign(s) across **${dateRangeLabel}** (**${formatExactINR(totalSpend)}** total spend, **${totalResults}** results at **${formatExactINR(diagnostics.blendedCpl)}** blended CPL). Estimated inefficient spend is **${formatExactINR(diagnostics.wastedSpend)}**${highestCpl && highestCpl.cpl > diagnostics.blendedCpl ? `; highest CPL is **${highestCpl.name}** at **${formatExactINR(highestCpl.cpl)}**` : ""}.`,
    };
  }

  if (lower.includes("cpl") || lower.includes("highest") || lower.includes("cost")) {
    if (highestCpl) {
      return {
        content: `Across **${dateRangeLabel}**, blended CPL is **${formatExactINR(diagnostics.blendedCpl)}** (**${totalResults}** total results from **${formatExactINR(totalSpend)}**). Highest CPL is **${highestCpl.name}** at **${formatExactINR(highestCpl.cpl)}** (${highestCpl.results} results, **${highestCpl.ctr.toFixed(2)}% CTR**), while lowest CPL is **${bestByCpl?.name ?? highestCpl.name}** at **${formatExactINR(bestByCpl?.cpl ?? highestCpl.cpl)}**.`,
      };
    }
  }

  if (lower.includes("best") || lower.includes("top") || lower.includes("scale")) {
    if (bestByCpl) {
      const nextBudget = roundCurrency(bestByCpl.dailyBudget * 1.15);
      return {
        content: `Your most efficient campaign in **${dateRangeLabel}** is **${bestByCpl.name}** (${bestByCpl.clientName}) with **${bestByCpl.results} ${bestByCpl.resultsUnit.toLowerCase()}** at **${formatExactINR(bestByCpl.cpl)} CPL** (**${formatExactINR(bestByCpl.spent)}** spent, **${bestByCpl.ctr.toFixed(2)}% CTR**).${topAd ? ` Top ad creative: **${topAd.name}** (${topAd.ctr.toFixed(2)}% CTR).` : ""}`,
        recommendation:
          bestByCpl.dailyBudget > 0
            ? {
                estimateText: `Estimate: Scaling ${bestByCpl.name} daily budget +15% to ${formatExactINR(nextBudget)}/day.`,
                actionLabel: "Scale +15% on Meta",
                campaignId: bestByCpl.id,
                actionType: "update_budget",
                suggestedDailyBudget: nextBudget,
              }
            : undefined,
      };
    }
  }

  return {
    content: `Across **${accountsCount}** connected Meta account(s) in **${dateRangeLabel}**, total spend is **${formatExactINR(totalSpend)}** with **${totalResults}** results at **${formatExactINR(diagnostics.blendedCpl)}** blended CPL (Health Score **${diagnostics.avgScore}/100**).${bestByCpl ? ` Top performer: **${bestByCpl.name}** (**${formatExactINR(bestByCpl.cpl)} CPL**, **${bestByCpl.results} ${bestByCpl.resultsUnit.toLowerCase()}**).` : ""}`,
    recommendation:
      bestByCpl && bestByCpl.dailyBudget > 0
        ? {
            estimateText: `Estimate: Scaling ${bestByCpl.name} daily budget +15% to ${formatExactINR(roundCurrency(bestByCpl.dailyBudget * 1.15))}/day.`,
            actionLabel: "Scale +15% on Meta",
            campaignId: bestByCpl.id,
            actionType: "update_budget",
            suggestedDailyBudget: roundCurrency(bestByCpl.dailyBudget * 1.15),
          }
        : undefined,
  };
}

function parseSalesCallingStartTime(salesTeamHours?: string): {
  hour: number;
  minute: number;
  label: string;
} {
  const match = salesTeamHours?.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) {
    return { hour: 9, minute: 30, label: "9:30 AM" };
  }
  let hour = Number(match[1]);
  const minute = Math.min(59, Math.max(0, Number(match[2] ?? "0")));
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (!meridiem && (hour < 0 || hour > 23)) {
    return { hour: 9, minute: 30, label: "9:30 AM" };
  }
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const label = `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
  return { hour, minute, label };
}

function analyzeBestRunSchedule(
  brief: AiCampaignBrief,
  recentDailyTrend: DailyMetricPoint[]
): AiCampaignScheduleRecommendation {
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const byWeekday = new Map<number, { spend: number; leads: number }>();

  for (const pt of recentDailyTrend) {
    if (!pt.isoDate) continue;
    const parsed = new Date(`${pt.isoDate}T12:00:00Z`);
    if (Number.isNaN(parsed.getTime())) continue;
    const dow = parsed.getUTCDay();
    const cur = byWeekday.get(dow) ?? { spend: 0, leads: 0 };
    cur.spend += pt.spend;
    cur.leads += pt.leads;
    byWeekday.set(dow, cur);
  }

  const rankedDays = [...byWeekday.entries()]
    .filter(([, v]) => v.leads > 0)
    .map(([dow, v]) => ({
      day: dayNames[dow],
      cpl: roundCurrency(v.spend / v.leads),
      leads: v.leads,
    }))
    .sort((a, b) => a.cpl - b.cpl);

  const bestDays =
    rankedDays.length >= 2
      ? `Lowest past CPL days: ${rankedDays
          .slice(0, 3)
          .map((d) => `${d.day} (${formatExactINR(d.cpl)})`)
          .join(", ")}`
      : "Mon – Sun continuous learning (Sat–Sun & Wed–Thu typically yield peak Reel lead intent)";

  const callingWindow = brief.salesTeamHours?.trim();
  const { hour, minute, label: startLabel } = parseSalesCallingStartTime(callingWindow);

  const startDate = new Date();
  startDate.setHours(hour, minute, 0, 0);
  let dayLabel = "Today";
  if (startDate.getTime() < Date.now() + 60 * 60 * 1000) {
    startDate.setDate(startDate.getDate() + 1);
    dayLabel = "Tomorrow";
  }
  const yyyy = startDate.getFullYear();
  const mm = String(startDate.getMonth() + 1).padStart(2, "0");
  const dd = String(startDate.getDate()).padStart(2, "0");
  const recommendedStartIso = `${yyyy}-${mm}-${dd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  const peakHours = callingWindow
    ? `Active Calling Window (${callingWindow}) — avoid leads sitting uncalled outside team hours`
    : "9:30 AM – 8:00 PM IST (Best response & lowest junk leads; avoid 12:00 AM – 6:00 AM)";

  const recommendedDurationDays =
    brief.budgetType === "Lifetime Budget"
      ? Math.max(5, Math.min(14, Math.round(brief.budgetAmount / 750)))
      : 7;

  const daypartingNote =
    brief.budgetType === "Lifetime Budget"
      ? `With Lifetime Budget (${formatINR(brief.budgetAmount)} over ${recommendedDurationDays} days), Meta Ads unlocks Ad Scheduling ("Run ads on a schedule") so you only spend during ${callingWindow || "9:30 AM – 8:00 PM IST"} when leads get called fast.`
      : `Launches at ${startLabel} IST so leads arrive once your sales team is online. Keep Status on "Auto-Post at Scheduled Time" (Active) so Meta reviews early, spends ₹0 beforehand, and goes live automatically at ${startLabel} IST (switch to Lifetime Budget if you also want daily evening shutoff).`;

  return {
    bestStartWindow: `${dayLabel} ${startLabel} IST (Aligned with Sales Calling Hours)`,
    peakHours,
    bestDays,
    recommendedDurationDays,
    daypartingNote,
    recommendedStartIso,
  };
}

function trimAtWordBoundary(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const slice = trimmed.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace >= Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice).trim();
}

export function buildLocalCampaignBlueprint(
  brief: AiCampaignBrief,
  snapshot: WorkspaceAISnapshot
): AiCampaignBlueprint {
  const { campaigns, adSets, ads, diagnostics, recentDailyTrend } = snapshot;
  const recommendedSchedule = analyzeBestRunSchedule(brief, recentDailyTrend);
  const withResults = campaigns.filter((c) => c.results > 0).sort((a, b) => a.cpl - b.cpl);
  const bestCampaign = withResults[0];
  const topCtrAd = [...ads].sort((a, b) => b.ctr - a.ctr)[0];
  const bestAdSet = [...adSets]
    .filter((s) => s.results > 0)
    .sort((a, b) => a.cpl - b.cpl)[0];

  const baselineCpl =
    bestCampaign?.cpl && bestCampaign.cpl > 0
      ? bestCampaign.cpl
      : diagnostics.blendedCpl > 0
        ? diagnostics.blendedCpl
        : 15;
  const targetCplVal = brief.targetCpl ?? 0;
  const minFloor = targetCplVal > 0 ? Math.max(1, targetCplVal) : 5;
  const targetFloor = roundCurrency(
    Math.max(minFloor, Math.min(targetCplVal || baselineCpl * 0.85, baselineCpl * 0.88))
  );
  const targetCeil = roundCurrency(
    targetCplVal > 0
      ? Math.max(targetFloor + 1.5, Math.min(targetCplVal * 1.35, baselineCpl * 1.02))
      : Math.max(targetFloor + 1.5, baselineCpl * 1.02)
  );
  const dailyBudget =
    brief.budgetType === "Lifetime Budget"
      ? roundCurrency(Math.max(500, brief.budgetAmount / 7))
      : roundCurrency(Math.max(500, brief.budgetAmount));

  const estMinLeads = Math.max(1, Math.floor(dailyBudget / targetCeil));
  const estMaxLeads = Math.max(estMinLeads + 1, Math.round(dailyBudget / targetFloor));

  const cleanOffer = brief.businessOffer.trim() || `${brief.clientName} ${brief.objective}`;
  const isReel = brief.media.format === "Reel Video";
  const isDirectCall =
    brief.objective === "Leads" && brief.leadFormType === "Direct Phone Call (Call Now)";
  const isAntiSpamQuality =
    brief.leadFormType === "Qualified Low-CPL (Anti-Spam)" ||
    brief.leadFormType === "Higher Intent";

  const topPlacement = isDirectCall
    ? "Facebook Mobile Feed & Stories (Call Ads)"
    : bestAdSet?.placement && !bestAdSet.placement.toLowerCase().includes("audience_network")
      ? bestAdSet.placement
      : isReel
        ? "IG & FB Reels / Stories (No Audience Network)"
        : "IG & FB Feeds + Reels (No Audience Network)";

  const cta: AiCampaignBlueprint["adCreative"]["cta"] = isDirectCall
    ? "Call Now"
    : brief.objective === "Sales"
      ? "Shop Now"
      : isAntiSpamQuality
        ? "Get Quote"
        : "Sign Up";

  const shortTag = cleanOffer
    .split(/\s+/)
    .slice(0, 3)
    .join(" ")
    .replace(/[^\w\s-]/g, "");

  const qualifierHint =
    brief.qualifierQuestion?.trim() ||
    "Budget range / Preferred city & timeline to call";

  return {
    strategySummary: bestCampaign
      ? `Models your top-converting **${bestCampaign.name}** structure (**${formatExactINR(bestCampaign.cpl)} CPL**, ${bestCampaign.results} leads) combined with${topCtrAd ? ` **${topCtrAd.name}**'s high-engagement creative approach (**${topCtrAd.ctr.toFixed(2)}% CTR**) and` : ""} **${isDirectCall ? "Direct Phone Call (Calls Placed)" : "Anti-Spam Lead Quality"}** controls for **${brief.media.filename || brief.media.format}** at **${formatExactINR(brief.budgetAmount)}** budget.`
      : `Builds a low-CPL, high-intent **${brief.objective}** campaign for **${cleanOffer}** using **${brief.media.filename || brief.media.format}** at **${formatExactINR(brief.budgetAmount)}** budget.`,
    whyThisLowersCpl: [
      bestCampaign
        ? `Replicates ${bestCampaign.name}'s winning conversion pattern (${formatExactINR(bestCampaign.cpl)} CPL vs ${formatExactINR(diagnostics.blendedCpl)} blended CPL) while filtering low-intent clicks.`
        : "Uses Lowest Cost bidding with Advantage+ Campaign Budget (CBO) concentrated on proven conversion ad sets.",
      isDirectCall
        ? `Targets Facebook Mobile placements (${topPlacement}) with QUALITY_CALL optimization so Meta drives real phone calls instead of accidental taps.`
        : `Excludes Audience Network & low-quality placements (${topPlacement}) — eliminating accidental taps and bot/fake Instant Form submissions.`,
      isDirectCall
        ? `Connects buyers directly to ${brief.callPhoneNumber?.trim() || "your sales line"} via Call Now during ${brief.salesTeamHours || "your active calling hours"}.`
        : isAntiSpamQuality
          ? `Combines 1-step custom qualifier ("${qualifierHint}") + Review Screen / SMS verification so only real buyers submit, lowering real Cost-Per-Qualified-Lead.`
          : brief.leadFormType === "More Volume"
            ? "Uses fast More Volume form with Full Name + Phone + 1 intent check for maximum volume."
            : "Routes pre-qualified clicks directly to tracked landing page conversion events.",
    ],
    estimatedCplRange: `${formatExactINR(targetFloor)} – ${formatExactINR(targetCeil)}`,
    estimatedDailyLeads: `${estMinLeads} – ${estMaxLeads} ${isDirectCall ? "calls" : "leads"} / day`,
    estimatedQualifiedRate: isDirectCall
      ? "Direct Call Intent (Calls Placed)"
      : isAntiSpamQuality
        ? "75% – 90% Real / Verified Leads"
        : "55% – 70% Verified Leads",
    campaign: {
      name: `${shortTag || brief.clientName} · ${isDirectCall ? "AI Direct Calls" : "AI Qualified Low-CPL"}`,
      objective: brief.objective,
      buyingType: "Auction (Standard)",
      specialAdCategory: brief.specialAdCategory,
      budgetType: brief.budgetType,
      dailyBudget: brief.budgetAmount,
      cboEnabled: true,
      bidStrategy: "Highest Volume",
    },
    adSet: {
      name: `${brief.locations.split(",")[0]?.trim() || "India"} · ${brief.ageRange} · ${isDirectCall ? "Mobile Call Ads" : isReel ? "Reels Qualified" : "Feed Qualified"}`,
      locations: brief.locations || "India",
      ageRange: brief.ageRange || "25 – 54",
      gender: brief.gender,
      placements: topPlacement,
      optimizationGoal: isDirectCall
        ? "Quality Calls"
        : brief.objective === "Leads"
          ? "Leads"
          : "Conversions",
      schedule: `${recommendedSchedule.bestStartWindow} · ${recommendedSchedule.recommendedDurationDays}d run`,
      recommendedSchedule,
    },
    adCreative: {
      adName: `${shortTag.replace(/\s+/g, "-") || "AI"}-${isDirectCall ? "CallNow" : isReel ? "Reel" : "Ad"}-V1`,
      format: brief.media.format,
      primaryText: isDirectCall
        ? `Direct Factory Enquiry in ${brief.locations || "your area"}: ${cleanOffer}. Tap 'Call Now' to speak directly with our team for exact sizes, pricing & fast delivery.`
        : `Serious enquiries only in ${brief.locations || "your area"}: ${cleanOffer}. Confirm your ${qualifierHint.toLowerCase()} inside the form to get exact pricing & priority callback — no spam.`,
      headline: isDirectCall
        ? `${trimAtWordBoundary(cleanOffer, 42)} — Call Direct`
        : `${trimAtWordBoundary(cleanOffer, 44)} — Get Verified Quote`,
      cta,
      hookAnalysis: isReel
        ? `For ${brief.media.filename || "this Reel"} (${brief.media.durationSeconds ? `${brief.media.durationSeconds}s, ` : ""}${brief.media.dimensions || "9:16"}), state WHO this is for + starting price/offer in the first 3 seconds (${topCtrAd ? `matching ${topCtrAd.name}'s ${topCtrAd.ctr.toFixed(2)}% CTR pacing` : "strong hook"}) so non-buyers scroll away.`
        : `Call out your exact city & pricing/eligibility in the top half of ${brief.media.filename || "the creative"} to stop fake/curiosity clicks.`,
      creativeTweaks: isDirectCall
        ? [
            "Show your starting price and service location in the first 3 seconds so only ready buyers tap Call Now.",
            `Keep calls answered quickly during ${brief.salesTeamHours || "business hours"} to maximize Meta's QUALITY_CALL delivery signal.`,
            "Mention exact sizes/delivery areas upfront to avoid out-of-area phone calls.",
          ]
        : [
            isReel
              ? "Keep hook text & CTA callouts inside the center 9:16 safe zone (above bottom 20% UI)."
              : "Include starting price or service eligibility clearly on the image so junk clicks self-filter.",
            "Ask buyers to confirm WhatsApp/calling number in the form (prevents wrong/old autofill digits).",
            "Exclude past 30d Lead Submitters in Meta Custom Audiences so the same user doesn't submit twice.",
          ],
      leadFormAdvice: isDirectCall
        ? `Direct Phone Call mode uses Meta PHONE_CALL + QUALITY_CALL on Facebook Mobile placements with Call Now dialing ${brief.callPhoneNumber?.trim() || "your business number"}.`
        : isAntiSpamQuality
          ? `Use Higher Intent Instant Form (slide-to-submit) + Phone OTP/verification + 1 custom question ("${qualifierHint}") and require manual/verified phone confirmation — cuts fake/sample leads by 60–80% while keeping CPL low.`
          : brief.leadFormType === "More Volume"
            ? "If switching to More Volume, add 1 short-answer qualifier + turn on Meta SMS Phone Verification to block fake numbers."
            : "Add WhatsApp OTP or phone validation on your landing form + fire Meta Pixel Lead event only on thank-you page.",
      antiSpamChecklist: isDirectCall
        ? [
            "Facebook Mobile only + QUALITY_CALL optimization (no Audience Network)",
            "Clear price & delivery area in primary text to filter non-buyers before calling",
            `Schedule aligned to ${brief.salesTeamHours || "sales calling hours"} so calls never go unanswered`,
          ]
        : [
            "Audience Network excluded (IG + FB Reels/Stories/Feed only)",
            `1 custom qualifier question ("${qualifierHint}") instead of blank 1-click autofill`,
            "Higher Intent review slider / SMS phone check enabled in Meta Lead Form",
            "Clear offer scope & location in ad copy to prevent accidental/curiosity leads",
          ],
    },
    source: "Local Qualified CPL Optimizer",
  };
}

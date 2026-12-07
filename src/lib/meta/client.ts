import type {
  AdCreative,
  AdSet,
  Campaign,
  CampaignObjective,
  CampaignStatus,
  ConnectedAsset,
  Lead,
  MediaAsset,
} from "@/lib/types";

const META_GRAPH_VERSION = "v21.0";
const META_SCOPES = "ads_read,ads_management,leads_retrieval,pages_show_list,instagram_basic";

interface FacebookAuthResponse {
  accessToken?: string;
  userID?: string;
  expiresIn?: number;
}

interface FacebookLoginStatusResponse {
  status: string;
  authResponse?: FacebookAuthResponse | null;
}

interface FacebookSdk {
  init: (config: {
    appId: string;
    cookie?: boolean;
    xfbml?: boolean;
    version: string;
  }) => void;
  login: (
    callback: (response: FacebookLoginStatusResponse) => void,
    options?: { scope?: string; return_scopes?: boolean }
  ) => void;
}

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

export interface DiscoveredMetaPage {
  id: string;
  name: string;
  accessToken?: string;
  instagramId?: string;
  instagramHandle?: string;
}

export interface DiscoveredMetaAccount {
  id: string;
  name: string;
  businessPortfolio: string;
  currency: string;
  timezone: string;
  spend30d: number;
  monthlySpendCap: number;
  accountStatusLabel: string;
}

export interface FullMetaSyncResult {
  campaigns: Campaign[];
  adSets: AdSet[];
  ads: AdCreative[];
  mediaAssets: MediaAsset[];
  leads: Lead[];
}

export function getEnvMetaAppId(): string {
  return process.env.NEXT_PUBLIC_META_APP_ID?.trim() ?? "";
}

function getTokenStorageKey(uid?: string | null): string {
  return uid ? `adpilote_meta_token_${uid}` : "adpilote_meta_token";
}

function getPagesStorageKey(uid?: string | null): string {
  return uid ? `adpilote_meta_pages_${uid}` : "adpilote_meta_pages";
}

export function saveMetaSessionToken(token: string, uid?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(getTokenStorageKey(uid), token);
  } catch {
    // Ignore storage errors
  }
}

export function getMetaSessionToken(uid?: string | null): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(getTokenStorageKey(uid));
  } catch {
    return null;
  }
}

export function saveMetaSessionPages(pages: DiscoveredMetaPage[], uid?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(getPagesStorageKey(uid), JSON.stringify(pages));
  } catch {
    // Ignore storage errors
  }
}

export function getMetaSessionPages(uid?: string | null): DiscoveredMetaPage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(getPagesStorageKey(uid));
    return raw ? (JSON.parse(raw) as DiscoveredMetaPage[]) : [];
  } catch {
    return [];
  }
}

export function clearMetaSessionToken(uid?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(getTokenStorageKey(uid));
    window.sessionStorage.removeItem(getPagesStorageKey(uid));
  } catch {
    // Ignore storage errors
  }
}

export function loadFacebookSdk(appId: string): Promise<FacebookSdk> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Facebook Login is only available in the browser."));
  }

  const trimmedId = appId.trim();
  if (!trimmedId) {
    return Promise.reject(new Error("Please enter your Meta App ID before connecting."));
  }

  if (window.FB) {
    window.FB.init({
      appId: trimmedId,
      cookie: false,
      xfbml: false,
      version: META_GRAPH_VERSION,
    });
    return Promise.resolve(window.FB);
  }

  return new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      if (!window.FB) {
        reject(new Error("Facebook SDK loaded without window.FB."));
        return;
      }
      window.FB.init({
        appId: trimmedId,
        cookie: false,
        xfbml: false,
        version: META_GRAPH_VERSION,
      });
      resolve(window.FB);
    };

    const existing = document.getElementById("facebook-jssdk");
    if (existing) {
      existing.addEventListener("error", () => {
        reject(
          new Error(
            "Failed to load Facebook SDK. Disable tracker blockers for connect.facebook.net and retry."
          )
        );
      });
      return;
    }

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      reject(
        new Error(
          "Could not load Facebook Login SDK (connect.facebook.net). Check network or tracker blockers."
        )
      );
    };
    document.body.appendChild(script);
  });
}

export async function loginWithFacebookPopup(appId: string): Promise<string> {
  const fb = await loadFacebookSdk(appId);
  return new Promise((resolve, reject) => {
    fb.login(
      (response) => {
        const token = response?.authResponse?.accessToken;
        if (!token) {
          reject(
            new Error(
              "Facebook authorization was cancelled or permissions were not granted."
            )
          );
          return;
        }
        resolve(token);
      },
      { scope: META_SCOPES, return_scopes: true }
    );
  });
}

function formatMetaCurrency(code?: string): string {
  switch ((code ?? "INR").toUpperCase()) {
    case "INR":
      return "INR (₹)";
    case "USD":
      return "USD ($)";
    case "AED":
      return "AED (د.إ)";
    case "EUR":
      return "EUR (€)";
    case "GBP":
      return "GBP (£)";
    default:
      return (code ?? "USD").toUpperCase();
  }
}

interface GraphErrorPayload {
  error?: { message?: string };
}

async function graphGet<T>(path: string, accessToken: string): Promise<T> {
  const sep = path.includes("?") ? "&" : "?";
  const url = `https://graph.facebook.com/${META_GRAPH_VERSION}/${path}${sep}access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url);
  const json = (await res.json()) as T & GraphErrorPayload;
  if (!res.ok || json.error) {
    throw new Error(json.error?.message || `Meta Graph API error (${res.status})`);
  }
  return json;
}

async function graphPost(
  objectId: string,
  params: Record<string, string>,
  accessToken: string
): Promise<void> {
  const body = new URLSearchParams({
    ...params,
    access_token: accessToken,
  });
  const res = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${objectId}`, {
    method: "POST",
    body,
  });
  const json = (await res.json()) as { success?: boolean } & GraphErrorPayload;
  if (!res.ok || json.error) {
    throw new Error(json.error?.message || `Meta Graph API update error (${res.status})`);
  }
}

export async function updateMetaObjectOnGraph(
  objectId: string,
  patch: { status?: "Active" | "Paused" | "Draft"; dailyBudgetMajor?: number },
  accessToken: string
): Promise<void> {
  const params: Record<string, string> = {};
  if (patch.status === "Active" || patch.status === "Paused") {
    params.status = patch.status === "Active" ? "ACTIVE" : "PAUSED";
  }
  if (typeof patch.dailyBudgetMajor === "number" && patch.dailyBudgetMajor > 0) {
    params.daily_budget = String(Math.round(patch.dailyBudgetMajor * 100));
  }
  if (Object.keys(params).length === 0) return;
  await graphPost(objectId, params, accessToken);
}

interface RawAdAccount {
  id: string;
  account_id?: string;
  name?: string;
  currency?: string;
  timezone_name?: string;
  account_status?: number;
  spend_cap?: string;
  business?: { id?: string; name?: string };
  insights?: {
    data?: Array<{ spend?: string }>;
  };
}

interface RawPage {
  id: string;
  name?: string;
  access_token?: string;
  instagram_business_account?: {
    id?: string;
    username?: string;
  };
}

function mapRawAdAccount(raw: RawAdAccount): DiscoveredMetaAccount {
  const spendCapMinor = Number(raw.spend_cap ?? 0);
  const spend30d = Math.round(Number(raw.insights?.data?.[0]?.spend ?? 0));
  const statusLabel = raw.account_status === 1 ? "Active" : "Attention Required";
  return {
    id: raw.id.startsWith("act_") ? raw.id : `act_${raw.account_id ?? raw.id}`,
    name: raw.name?.trim() || `Ad Account ${raw.account_id ?? raw.id}`,
    businessPortfolio: raw.business?.name?.trim() || "Meta Ads Portfolio",
    currency: formatMetaCurrency(raw.currency),
    timezone: raw.timezone_name || "UTC",
    spend30d: Number.isFinite(spend30d) ? spend30d : 0,
    monthlySpendCap:
      Number.isFinite(spendCapMinor) && spendCapMinor > 0
        ? Math.round(spendCapMinor / 100)
        : 250000,
    accountStatusLabel: statusLabel,
  };
}

export async function fetchMetaDiscovery(accessToken: string): Promise<{
  accounts: DiscoveredMetaAccount[];
  pages: DiscoveredMetaPage[];
}> {
  const [accountsRes, pagesRes] = await Promise.all([
    graphGet<{ data?: RawAdAccount[] }>(
      "me/adaccounts?fields=id,account_id,name,currency,timezone_name,account_status,spend_cap,insights.date_preset(last_30d){spend}&limit=50",
      accessToken
    ),
    graphGet<{ data?: RawPage[] }>(
      "me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50",
      accessToken
    ).catch(() => ({ data: [] as RawPage[] })),
  ]);

  const accounts: DiscoveredMetaAccount[] = (accountsRes.data ?? []).map(mapRawAdAccount);

  const pages: DiscoveredMetaPage[] = (pagesRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.name?.trim() || `Page ${p.id}`,
    accessToken: p.access_token,
    instagramId: p.instagram_business_account?.id,
    instagramHandle: p.instagram_business_account?.username
      ? `@${p.instagram_business_account.username}`
      : undefined,
  }));

  return { accounts, pages };
}

export async function fetchMetaAccountById(
  adAccountId: string,
  accessToken: string
): Promise<{
  accounts: DiscoveredMetaAccount[];
  pages: DiscoveredMetaPage[];
}> {
  const cleaned = adAccountId.trim().replace(/^act_/i, "");
  const cleanId = `act_${cleaned}`;
  const [rawAccount, pagesRes] = await Promise.all([
    graphGet<RawAdAccount>(
      `${cleanId}?fields=id,account_id,name,currency,timezone_name,account_status,spend_cap,insights.date_preset(last_30d){spend}`,
      accessToken
    ),
    graphGet<{ data?: RawPage[] }>(
      "me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50",
      accessToken
    ).catch(() => ({ data: [] as RawPage[] })),
  ]);

  const pages: DiscoveredMetaPage[] = (pagesRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.name?.trim() || `Page ${p.id}`,
    accessToken: p.access_token,
    instagramId: p.instagram_business_account?.id,
    instagramHandle: p.instagram_business_account?.username
      ? `@${p.instagram_business_account.username}`
      : undefined,
  }));

  return {
    accounts: [mapRawAdAccount(rawAccount)],
    pages,
  };
}

function mapMetaObjective(rawObjective?: string): CampaignObjective {
  const obj = (rawObjective ?? "").toUpperCase();
  if (obj.includes("LEAD")) return "Leads";
  if (obj.includes("SALE") || obj.includes("CATALOG")) return "Sales";
  if (obj.includes("ENGAGE") || obj.includes("AWARENESS") || obj.includes("TRAFFIC")) {
    return "Engagement";
  }
  return "Conversions";
}

function mapMetaStatus(effectiveStatus?: string, status?: string): CampaignStatus {
  const s = (effectiveStatus ?? status ?? "").toUpperCase();
  if (s === "ACTIVE") return "Active";
  if (s === "PAUSED" || s === "CAMPAIGN_PAUSED" || s === "ADSET_PAUSED") return "Paused";
  return "Draft";
}

interface RawInsight {
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  ctr?: string;
  cpm?: string;
  cpc?: string;
  frequency?: string;
  actions?: Array<{ action_type?: string; value?: string }>;
  action_values?: Array<{ action_type?: string; value?: string }>;
}

const LEAD_ACTION_PRIORITY = [
  "lead",
  "onsite_conversion.lead_grouped",
  "leadgen_grouped",
  "onsite_web_lead",
  "onsite_conversion.lead",
  "offsite_conversion.fb_pixel_lead",
  "click_to_call_native_call_placed",
  "call_placed",
  "onsite_conversion.call_placed",
  "click_to_call_call_confirm",
  "onsite_conversion.messaging_user_call_placed",
  "click_to_call",
  "click_to_call_native_20s_call_connect",
  "click_to_call_native_60s_call_connect",
  "onsite_conversion.messaging_conversation_started_7d",
  "onsite_conversion.total_messaging_connection",
  "onsite_conversion.messaging_first_reply",
  "offsite_conversion.fb_pixel_complete_registration",
  "complete_registration",
  "contact_total",
] as const;

const PURCHASE_ACTION_PRIORITY = [
  "purchase",
  "offsite_conversion.fb_pixel_purchase",
  "onsite_conversion.purchase",
] as const;

function pickActionCount(
  actions: RawInsight["actions"],
  priorityOrder: readonly string[],
  fallbackPattern?: RegExp
): number {
  if (!actions || actions.length === 0) return 0;

  for (const actionType of priorityOrder) {
    const match = actions.find((a) => a.action_type === actionType);
    const val = Math.round(Number(match?.value ?? 0)) || 0;
    if (val > 0) return val;
  }

  if (fallbackPattern) {
    for (const action of actions) {
      if (action.action_type && fallbackPattern.test(action.action_type)) {
        const val = Math.round(Number(action.value ?? 0)) || 0;
        if (val > 0) return val;
      }
    }
  }

  return 0;
}

function extractLeadAndPurchaseCounts(actions?: RawInsight["actions"]) {
  const leads = pickActionCount(
    actions,
    LEAD_ACTION_PRIORITY,
    /(?:^|\.)(?:.*lead.*|.*call_placed.*|.*call_connect.*|.*call_confirm.*)$/i
  );
  const purchases = pickActionCount(actions, PURCHASE_ACTION_PRIORITY);
  return { leads, purchases };
}

interface RawCampaign {
  id: string;
  name?: string;
  objective?: string;
  buying_type?: string;
  status?: string;
  effective_status?: string;
  daily_budget?: string;
  lifetime_budget?: string;
  bid_strategy?: string;
  special_ad_categories?: string[];
  insights?: { data?: RawInsight[] };
}

export async function fetchMetaCampaigns(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string
): Promise<Campaign[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const res = await graphGet<{ data?: RawCampaign[] }>(
    `${cleanAccountId}/campaigns?fields=id,name,objective,buying_type,status,effective_status,daily_budget,lifetime_budget,bid_strategy,special_ad_categories,insights.date_preset(last_30d){spend,impressions,reach,clicks,ctr,cpm,cpc,frequency,actions,action_values}&limit=50`,
    accessToken
  );

  return (res.data ?? []).map((raw) => {
    const objective = mapMetaObjective(raw.objective);
    const insight = raw.insights?.data?.[0];
    const spent = Math.round(Number(insight?.spend ?? 0)) || 0;
    const impressions = Math.round(Number(insight?.impressions ?? 0)) || 0;
    const reach = Math.round(Number(insight?.reach ?? 0)) || 0;
    const clicks = Math.round(Number(insight?.clicks ?? 0)) || 0;
    const ctr = Math.round((Number(insight?.ctr ?? 0) || 0) * 100) / 100;
    const cpm = Math.round(Number(insight?.cpm ?? 0)) || 0;
    const cpc = Math.round((Number(insight?.cpc ?? 0) || 0) * 100) / 100;
    const frequency = Math.round((Number(insight?.frequency ?? 0) || 0) * 10) / 10;

    const { leads, purchases } = extractLeadAndPurchaseCounts(insight?.actions);
    const results = objective === "Sales" ? purchases : leads || purchases;
    const cpl = results > 0 ? Math.round(spent / results) : 0;

    const purchaseVal = Number(
      insight?.action_values?.find(
        (v) =>
          v.action_type === "purchase" ||
          v.action_type === "offsite_conversion.fb_pixel_purchase"
      )?.value ?? 0
    );
    const roas = spent > 0 && purchaseVal > 0 ? Math.round((purchaseVal / spent) * 10) / 10 : 0;

    const dailyBudgetMinor = Number(raw.daily_budget ?? 0);
    const lifetimeBudgetMinor = Number(raw.lifetime_budget ?? 0);
    const dailyBudget =
      dailyBudgetMinor > 0
        ? Math.round(dailyBudgetMinor / 100)
        : lifetimeBudgetMinor > 0
          ? Math.round(lifetimeBudgetMinor / 100)
          : 0;

    return {
      id: raw.id,
      name: raw.name?.trim() || `Campaign ${raw.id}`,
      clientId,
      clientName,
      adAccountId: cleanAccountId,
      objective,
      buyingType: raw.buying_type === "RESERVED" ? "Reservation" : "Auction",
      specialAdCategory:
        raw.special_ad_categories && raw.special_ad_categories.length > 0
          ? raw.special_ad_categories.join(", ")
          : "None",
      status: mapMetaStatus(raw.effective_status, raw.status),
      budgetType: raw.daily_budget ? "Daily Budget" : "Lifetime Budget",
      dailyBudget,
      cboEnabled: Boolean(raw.daily_budget || raw.lifetime_budget),
      bidStrategy: raw.bid_strategy || "Lowest Cost",
      spent,
      results,
      resultsUnit: objective === "Sales" ? "Sales" : objective === "Leads" ? "Leads" : "Conv.",
      cpl,
      roas,
      frequency,
      cpm,
      cpc,
      ctr,
      impressions,
      reach,
      clicks,
    };
  });
}

interface RawAdSet {
  id: string;
  name?: string;
  campaign_id?: string;
  campaign?: { id?: string; name?: string };
  status?: string;
  effective_status?: string;
  daily_budget?: string;
  optimization_goal?: string;
  targeting?: {
    age_min?: number;
    age_max?: number;
    genders?: number[];
    geo_locations?: { countries?: string[] };
    publisher_platforms?: string[];
  };
  insights?: { data?: RawInsight[] };
}

export async function fetchMetaAdSets(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string
): Promise<AdSet[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const res = await graphGet<{ data?: RawAdSet[] }>(
    `${cleanAccountId}/adsets?fields=id,name,campaign_id,campaign{id,name},status,effective_status,daily_budget,optimization_goal,targeting,insights.date_preset(last_30d){spend,reach,impressions,clicks,ctr,actions}&limit=100`,
    accessToken
  );

  return (res.data ?? []).map((raw) => {
    const insight = raw.insights?.data?.[0];
    const spent = Math.round(Number(insight?.spend ?? 0)) || 0;
    const reach = Math.round(Number(insight?.reach ?? 0)) || 0;
    const impressions = Math.round(Number(insight?.impressions ?? 0)) || 0;
    const clicks = Math.round(Number(insight?.clicks ?? 0)) || 0;
    const ctr = Math.round((Number(insight?.ctr ?? 0) || 0) * 100) / 100;
    const { leads, purchases } = extractLeadAndPurchaseCounts(insight?.actions);
    const results = leads || purchases;
    const cpl = results > 0 ? Math.round(spent / results) : 0;

    const countries = raw.targeting?.geo_locations?.countries?.join(", ") || "All Locations";
    const ageRange = `${raw.targeting?.age_min ?? 18}–${raw.targeting?.age_max ?? 65}+`;
    const genderCode = raw.targeting?.genders?.[0];
    const gender = genderCode === 1 ? "Men" : genderCode === 2 ? "Women" : "All";
    const placement =
      raw.targeting?.publisher_platforms?.join(", ") || "Advantage+ Placements";

    return {
      id: raw.id,
      name: raw.name?.trim() || `Ad Set ${raw.id}`,
      campaignId: raw.campaign_id ?? raw.campaign?.id ?? "",
      campaignName: raw.campaign?.name?.trim() || "Campaign",
      clientId,
      clientName,
      audience: countries === "All Locations" ? "Broad / Advantage+" : `Geo: ${countries}`,
      locations: countries,
      ageRange,
      gender,
      placement,
      optimizationGoal: raw.optimization_goal || "OFFSITE_CONVERSIONS",
      schedule: "Continuous",
      status: mapMetaStatus(raw.effective_status, raw.status) === "Active" ? "Active" : "Paused",
      dailyBudget: Math.round((Number(raw.daily_budget ?? 0) || 0) / 100),
      spent,
      reach,
      impressions,
      clicks,
      results,
      resultsLabel: purchases > 0 && leads === 0 ? "Sales" : "Leads",
      cpl,
      ctr,
    };
  });
}

interface RawAd {
  id: string;
  name?: string;
  adset_id?: string;
  adset?: { id?: string; name?: string };
  campaign_id?: string;
  campaign?: { id?: string; name?: string };
  status?: string;
  effective_status?: string;
  creative?: {
    id?: string;
    title?: string;
    body?: string;
    call_to_action_type?: string;
    video_id?: string;
    object_story_spec?: {
      link_data?: {
        link?: string;
        message?: string;
        name?: string;
        child_attachments?: unknown[];
      };
      video_data?: {
        message?: string;
        title?: string;
        call_to_action?: { type?: string; value?: { link?: string } };
      };
    };
  };
  insights?: { data?: RawInsight[] };
}

export async function fetchMetaAds(
  adAccountId: string,
  clientId: string,
  clientName: string,
  pages: DiscoveredMetaPage[],
  accessToken: string
): Promise<AdCreative[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const res = await graphGet<{ data?: RawAd[] }>(
    `${cleanAccountId}/ads?fields=id,name,adset_id,adset{id,name},campaign_id,campaign{id,name},status,effective_status,creative{id,title,body,call_to_action_type,video_id,object_story_spec},insights.date_preset(last_30d){spend,impressions,clicks,ctr,actions}&limit=100`,
    accessToken
  );

  const primaryPage = pages[0];

  return (res.data ?? []).map((raw) => {
    const insight = raw.insights?.data?.[0];
    const spent = Math.round(Number(insight?.spend ?? 0)) || 0;
    const impressions = Math.round(Number(insight?.impressions ?? 0)) || 0;
    const clicks = Math.round(Number(insight?.clicks ?? 0)) || 0;
    const ctr = Math.round((Number(insight?.ctr ?? 0) || 0) * 100) / 100;
    const { leads, purchases } = extractLeadAndPurchaseCounts(insight?.actions);

    const story = raw.creative?.object_story_spec;
    const hasVideo = Boolean(raw.creative?.video_id || story?.video_data);
    const hasCarousel = Boolean(
      story?.link_data?.child_attachments && story.link_data.child_attachments.length > 0
    );

    const format: AdCreative["format"] = hasVideo
      ? "Reel Video"
      : hasCarousel
        ? "Carousel"
        : "Single Image";

    return {
      id: raw.id,
      name: raw.name?.trim() || `Ad ${raw.id}`,
      adSetId: raw.adset_id ?? raw.adset?.id ?? "",
      adSetName: raw.adset?.name?.trim() || "Ad Set",
      campaignId: raw.campaign_id ?? raw.campaign?.id ?? "",
      campaignName: raw.campaign?.name?.trim() || "Campaign",
      clientId,
      clientName,
      format,
      status: mapMetaStatus(raw.effective_status, raw.status) === "Active" ? "Active" : "Paused",
      impressions,
      clicks,
      ctr,
      spent,
      leads: leads || purchases,
      thumbstopRate: 0,
      facebookPage: primaryPage?.name ?? "Connected Page",
      instagramHandle: primaryPage?.instagramHandle ?? "@instagram",
      primaryText:
        raw.creative?.body ||
        story?.link_data?.message ||
        story?.video_data?.message ||
        "",
      headline:
        raw.creative?.title ||
        story?.link_data?.name ||
        story?.video_data?.title ||
        raw.name ||
        "",
      destinationUrl:
        story?.link_data?.link || story?.video_data?.call_to_action?.value?.link || "",
      cta:
        raw.creative?.call_to_action_type ||
        story?.video_data?.call_to_action?.type ||
        "LEARN_MORE",
    };
  });
}

interface RawAdImage {
  id?: string;
  hash?: string;
  name?: string;
  filename?: string;
  width?: number;
  height?: number;
  created_time?: string;
}

interface RawAdVideo {
  id: string;
  title?: string;
  length?: number;
  created_time?: string;
}

export async function fetchMetaMediaAssets(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string
): Promise<MediaAsset[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const [imagesRes, videosRes] = await Promise.all([
    graphGet<{ data?: RawAdImage[] }>(
      `${cleanAccountId}/adimages?fields=id,hash,name,filename,width,height,created_time&limit=40`,
      accessToken
    ).catch(() => ({ data: [] as RawAdImage[] })),
    graphGet<{ data?: RawAdVideo[] }>(
      `${cleanAccountId}/advideos?fields=id,title,length,created_time&limit=40`,
      accessToken
    ).catch(() => ({ data: [] as RawAdVideo[] })),
  ]);

  const images: MediaAsset[] = (imagesRes.data ?? []).map((img, idx) => ({
    id: img.hash ? `img_${img.hash}` : img.id || `img_${idx}`,
    filename: img.name || img.filename || `Image_${img.hash ?? idx}.jpg`,
    clientId,
    clientName,
    type: "Image",
    metaInfo: img.width && img.height ? `${img.width}×${img.height}` : "Meta Ad Image",
    ctr: 0,
    size: "Meta Library",
    uploadedAt: img.created_time ? img.created_time.slice(0, 10) : "Synced",
    dimensions: img.width && img.height ? `${img.width}×${img.height}` : undefined,
  }));

  const videos: MediaAsset[] = (videosRes.data ?? []).map((vid) => ({
    id: `vid_${vid.id}`,
    filename: vid.title?.trim() || `Video_${vid.id}.mp4`,
    clientId,
    clientName,
    type: "Video",
    metaInfo: vid.length ? `${Math.round(vid.length)}s Video` : "Meta Ad Video",
    ctr: 0,
    size: "Meta Library",
    uploadedAt: vid.created_time ? vid.created_time.slice(0, 10) : "Synced",
  }));

  return [...videos, ...images];
}

interface RawLeadForm {
  id: string;
  name?: string;
}

interface RawLeadRecord {
  id: string;
  created_time?: string;
  campaign_name?: string;
  ad_name?: string;
  field_data?: Array<{ name?: string; values?: string[] }>;
}

export async function fetchMetaPageLeads(
  pages: DiscoveredMetaPage[],
  clientId: string,
  clientName: string
): Promise<Lead[]> {
  const leads: Lead[] = [];

  for (const page of pages.slice(0, 5)) {
    if (!page.accessToken) continue;
    try {
      const formsRes = await graphGet<{ data?: RawLeadForm[] }>(
        `${page.id}/leadgen_forms?fields=id,name&limit=10`,
        page.accessToken
      );

      for (const form of (formsRes.data ?? []).slice(0, 5)) {
        try {
          const leadsRes = await graphGet<{ data?: RawLeadRecord[] }>(
            `${form.id}/leads?fields=id,created_time,campaign_name,ad_name,field_data&limit=25`,
            page.accessToken
          );

          for (const raw of leadsRes.data ?? []) {
            const getField = (keys: string[]) =>
              raw.field_data?.find((f) =>
                keys.some((k) => (f.name ?? "").toLowerCase().includes(k))
              )?.values?.[0] ?? "";

            const fullName =
              getField(["full_name", "name"]) ||
              `${getField(["first_name"])} ${getField(["last_name"])}`.trim() ||
              `Meta Lead ${raw.id.slice(-4)}`;
            const phone = getField(["phone"]);
            const email = getField(["email"]);

            leads.push({
              id: `meta_lead_${raw.id}`,
              name: fullName,
              phone: phone || "—",
              email: email || "—",
              source: "FB Instant Form",
              clientId,
              clientName,
              campaignName: raw.campaign_name || form.name || "Meta Lead Form",
              adName: raw.ad_name || page.name,
              assignedTo: "Unassigned",
              status: "New",
              estimatedValue: 0,
              capturedAgo: raw.created_time ? raw.created_time.slice(0, 10) : "Recent",
              followUpDate: "Pending",
              activities: [
                {
                  id: `act-${raw.id}`,
                  timestamp: raw.created_time ? raw.created_time.slice(0, 16).replace("T", " ") : "Synced",
                  text: `Imported from Meta Instant Form "${form.name || form.id}" on ${page.name}`,
                },
              ],
            });
          }
        } catch {
          // Skip inaccessible lead form
        }
      }
    } catch {
      // Skip page without leadgen access
    }
  }

  return leads;
}

export async function fetchAllMetaAccountData(
  adAccountId: string,
  clientId: string,
  clientName: string,
  pages: DiscoveredMetaPage[],
  accessToken: string
): Promise<FullMetaSyncResult> {
  // Let primary campaign fetch surface auth/token errors instead of reporting 0 results
  const [campaigns, adSets, ads, mediaAssets, leads] = await Promise.all([
    fetchMetaCampaigns(adAccountId, clientId, clientName, accessToken),
    fetchMetaAdSets(adAccountId, clientId, clientName, accessToken).catch(() => []),
    fetchMetaAds(adAccountId, clientId, clientName, pages, accessToken).catch(() => []),
    fetchMetaMediaAssets(adAccountId, clientId, clientName, accessToken).catch(() => []),
    fetchMetaPageLeads(pages, clientId, clientName).catch(() => []),
  ]);

  return {
    campaigns,
    adSets,
    ads,
    mediaAssets,
    leads,
  };
}

export function buildConnectedAssets(pages: DiscoveredMetaPage[]): ConnectedAsset[] {
  const assets: ConnectedAsset[] = [];
  pages.slice(0, 5).forEach((page, idx) => {
    assets.push({
      id: `pg-${page.id}-${idx}`,
      assetType: "Facebook Page",
      assetName: page.name,
      identifier: page.id,
      rolePermission: "Advertiser + Lead Retrieval",
      status: "Active",
    });
    if (page.instagramId && page.instagramHandle) {
      assets.push({
        id: `ig-${page.instagramId}-${idx}`,
        assetType: "Instagram Account",
        assetName: page.instagramHandle,
        identifier: page.instagramId,
        rolePermission: "Connected IG Identity",
        status: "Active",
      });
    }
  });
  return assets;
}

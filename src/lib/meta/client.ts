import type {
  Campaign,
  CampaignObjective,
  CampaignStatus,
  ConnectedAsset,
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

export function getEnvMetaAppId(): string {
  return process.env.NEXT_PUBLIC_META_APP_ID?.trim() ?? "";
}

function getTokenStorageKey(uid?: string | null): string {
  return uid ? `adpilote_meta_token_${uid}` : "adpilote_meta_token";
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

export function clearMetaSessionToken(uid?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(getTokenStorageKey(uid));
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
  instagram_business_account?: {
    id?: string;
    username?: string;
  };
}

export async function fetchMetaDiscovery(accessToken: string): Promise<{
  accounts: DiscoveredMetaAccount[];
  pages: DiscoveredMetaPage[];
}> {
  const [accountsRes, pagesRes] = await Promise.all([
    graphGet<{ data?: RawAdAccount[] }>(
      "me/adaccounts?fields=id,account_id,name,currency,timezone_name,account_status,spend_cap,business{id,name},insights.date_preset(last_30d){spend}&limit=50",
      accessToken
    ),
    graphGet<{ data?: RawPage[] }>(
      "me/accounts?fields=id,name,instagram_business_account{id,username}&limit=50",
      accessToken
    ).catch(() => ({ data: [] as RawPage[] })),
  ]);

  const accounts: DiscoveredMetaAccount[] = (accountsRes.data ?? []).map((raw) => {
    const spendCapMinor = Number(raw.spend_cap ?? 0);
    const spend30d = Math.round(Number(raw.insights?.data?.[0]?.spend ?? 0));
    const statusLabel = raw.account_status === 1 ? "Active" : "Attention Required";
    return {
      id: raw.id.startsWith("act_") ? raw.id : `act_${raw.account_id ?? raw.id}`,
      name: raw.name?.trim() || `Ad Account ${raw.account_id ?? raw.id}`,
      businessPortfolio: raw.business?.name?.trim() || "Personal / Direct Ad Account",
      currency: formatMetaCurrency(raw.currency),
      timezone: raw.timezone_name || "UTC",
      spend30d: Number.isFinite(spend30d) ? spend30d : 0,
      monthlySpendCap:
        Number.isFinite(spendCapMinor) && spendCapMinor > 0
          ? Math.round(spendCapMinor / 100)
          : 250000,
      accountStatusLabel: statusLabel,
    };
  });

  const pages: DiscoveredMetaPage[] = (pagesRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.name?.trim() || `Page ${p.id}`,
    instagramId: p.instagram_business_account?.id,
    instagramHandle: p.instagram_business_account?.username
      ? `@${p.instagram_business_account.username}`
      : undefined,
  }));

  return { accounts, pages };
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
  if (s === "PAUSED" || s === "CAMPAIGN_PAUSED") return "Paused";
  return "Draft";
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
  insights?: {
    data?: Array<{
      spend?: string;
      impressions?: string;
      reach?: string;
      clicks?: string;
      ctr?: string;
      cpm?: string;
      cpc?: string;
      frequency?: string;
      actions?: Array<{ action_type?: string; value?: string }>;
      cost_per_action_type?: Array<{ action_type?: string; value?: string }>;
    }>;
  };
}

export async function fetchMetaCampaigns(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string
): Promise<Campaign[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const res = await graphGet<{ data?: RawCampaign[] }>(
    `${cleanAccountId}/campaigns?fields=id,name,objective,buying_type,status,effective_status,daily_budget,lifetime_budget,bid_strategy,special_ad_categories,insights.date_preset(last_30d){spend,impressions,reach,clicks,ctr,cpm,cpc,frequency,actions,cost_per_action_type}&limit=50`,
    accessToken
  );

  return (res.data ?? []).map((raw) => {
    const objective = mapMetaObjective(raw.objective);
    const insight = raw.insights?.data?.[0];
    const spent = Math.round(Number(insight?.spend ?? 0));
    const impressions = Math.round(Number(insight?.impressions ?? 0));
    const reach = Math.round(Number(insight?.reach ?? 0));
    const clicks = Math.round(Number(insight?.clicks ?? 0));
    const ctr = Math.round(Number(insight?.ctr ?? 0) * 100) / 100;
    const cpm = Math.round(Number(insight?.cpm ?? 0));
    const cpc = Math.round(Number(insight?.cpc ?? 0) * 100) / 100;
    const frequency = Math.round(Number(insight?.frequency ?? 0) * 10) / 10;

    const leadAction = insight?.actions?.find(
      (a) =>
        a.action_type === "lead" ||
        a.action_type === "onsite_conversion.lead_grouped" ||
        a.action_type === "offsite_conversion.fb_pixel_lead"
    );
    const purchaseAction = insight?.actions?.find(
      (a) =>
        a.action_type === "purchase" ||
        a.action_type === "offsite_conversion.fb_pixel_purchase"
    );
    const resultsRaw =
      objective === "Sales"
        ? Number(purchaseAction?.value ?? 0)
        : Number(leadAction?.value ?? purchaseAction?.value ?? 0);
    const results = Number.isFinite(resultsRaw) ? Math.round(resultsRaw) : 0;
    const cpl = results > 0 ? Math.round(spent / results) : 0;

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
      spent: Number.isFinite(spent) ? spent : 0,
      results,
      resultsUnit: objective === "Sales" ? "Sales" : objective === "Leads" ? "Leads" : "Conv.",
      cpl,
      roas: 0,
      frequency: Number.isFinite(frequency) ? frequency : 0,
      cpm: Number.isFinite(cpm) ? cpm : 0,
      cpc: Number.isFinite(cpc) ? cpc : 0,
      ctr: Number.isFinite(ctr) ? ctr : 0,
      impressions: Number.isFinite(impressions) ? impressions : 0,
      reach: Number.isFinite(reach) ? reach : 0,
      clicks: Number.isFinite(clicks) ? clicks : 0,
    };
  });
}

export function buildConnectedAssets(pages: DiscoveredMetaPage[]): ConnectedAsset[] {
  const assets: ConnectedAsset[] = [];
  pages.slice(0, 3).forEach((page, idx) => {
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

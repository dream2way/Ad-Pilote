import { formatShortDate, resolveDateWindow } from "@/lib/date-range";
import { calculateCpl, roundCurrency } from "@/lib/format";
import { recordMetaApiCall } from "@/lib/telemetry/client";
import type {
  AdCreative,
  AdSet,
  AiCampaignBlueprint,
  Campaign,
  CampaignObjective,
  CampaignStatus,
  ConnectedAsset,
  DailyMetricPoint,
  DateRangeSelection,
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
  adsFund?: number;
  balance?: number;
  isPrepayAccount?: boolean;
  fundingSourceDisplay?: string;
  accountStatusCode?: number;
}

export interface PeriodSummaryMetrics {
  spend: number;
  leads: number;
  cpl: number;
  impressions: number;
  reach: number;
  clicks: number;
  roas: number;
}

export interface MetaAccountFundsInfo {
  adsFund?: number;
  balance: number;
  isPrepayAccount: boolean;
  fundingSourceDisplay?: string;
  accountStatusCode?: number;
  monthlySpendCap?: number;
}

export interface FullMetaSyncResult {
  campaigns: Campaign[];
  adSets: AdSet[];
  ads: AdCreative[];
  mediaAssets: MediaAsset[];
  leads: Lead[];
  dailyTrend: DailyMetricPoint[];
  prevPeriodSummary?: PeriodSummaryMetrics | null;
  accountFunds?: MetaAccountFundsInfo | null;
  adSetsSynced?: boolean;
  adsSynced?: boolean;
}

export interface MetaTokenInfo {
  isValid: boolean;
  type: "system_user" | "user" | "unknown";
  expiresAt: number | null; // Unix timestamp in seconds; 0 or null when never expires
  neverExpires: boolean;
  scopes?: string[];
}

export function getEnvMetaAppId(): string {
  return process.env.NEXT_PUBLIC_META_APP_ID?.trim() ?? "";
}

export function getMetaBillingUrl(adAccountId: string): string {
  const numericId = adAccountId.trim().replace(/^act_/i, "");
  return `https://adsmanager.facebook.com/ads/manager/account_settings/account_billing/?act=${encodeURIComponent(numericId)}`;
}

function getTokenStorageKey(uid?: string | null): string {
  return uid ? `adpilote_meta_token_${uid}` : "adpilote_meta_token";
}

function getPagesStorageKey(uid?: string | null): string {
  return uid ? `adpilote_meta_pages_${uid}` : "adpilote_meta_pages";
}

export function saveMetaSessionToken(
  token: string,
  uid?: string | null,
  remember = true
): void {
  if (typeof window === "undefined") return;
  const key = getTokenStorageKey(uid);
  try {
    if (remember) {
      window.localStorage.setItem(key, token);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
  try {
    window.sessionStorage.setItem(key, token);
  } catch {
    // Ignore storage errors
  }
}

export function getMetaSessionToken(uid?: string | null): string | null {
  if (typeof window === "undefined") return null;
  const key = getTokenStorageKey(uid);
  try {
    const session = window.sessionStorage.getItem(key);
    if (session) return session;
  } catch {
    // Ignore storage errors
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveMetaSessionPages(
  pages: DiscoveredMetaPage[],
  uid?: string | null,
  remember = true
): void {
  if (typeof window === "undefined") return;
  const key = getPagesStorageKey(uid);
  const serialized = JSON.stringify(pages);
  try {
    if (remember) {
      window.localStorage.setItem(key, serialized);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
  try {
    window.sessionStorage.setItem(key, serialized);
  } catch {
    // Ignore storage errors
  }
}

export function getMetaSessionPages(uid?: string | null): DiscoveredMetaPage[] {
  if (typeof window === "undefined") return [];
  const key = getPagesStorageKey(uid);
  try {
    const sessionRaw = window.sessionStorage.getItem(key);
    if (sessionRaw) return JSON.parse(sessionRaw) as DiscoveredMetaPage[];
  } catch {
    // Ignore storage errors
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as DiscoveredMetaPage[]) : [];
  } catch {
    return [];
  }
}

export function clearMetaSessionToken(uid?: string | null): void {
  if (typeof window === "undefined") return;
  const tokenKey = getTokenStorageKey(uid);
  const pagesKey = getPagesStorageKey(uid);
  try {
    window.localStorage.removeItem(tokenKey);
    window.localStorage.removeItem(pagesKey);
  } catch {
    // Ignore storage errors
  }
  try {
    window.sessionStorage.removeItem(tokenKey);
    window.sessionStorage.removeItem(pagesKey);
  } catch {
    // Ignore storage errors
  }
}

export function isMetaAuthError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return /session has expired|error validating access token|invalid oauth|access token.*expired|token.*expired|oauthexception|\(#190\)/i.test(
    message
  );
}

export async function inspectMetaToken(accessToken: string): Promise<MetaTokenInfo | null> {
  try {
    const res = await graphGet<{
      data?: {
        is_valid?: boolean;
        type?: string;
        expires_at?: number;
        scopes?: string[];
      };
    }>(`debug_token?input_token=${encodeURIComponent(accessToken)}`, accessToken);

    const data = res.data;
    if (!data) return null;

    const rawType = (data.type ?? "").toUpperCase();
    const type: MetaTokenInfo["type"] =
      rawType === "SYSTEM_USER" ? "system_user" : rawType === "USER" ? "user" : "unknown";
    const expiresAt = typeof data.expires_at === "number" ? data.expires_at : null;

    return {
      isValid: data.is_valid !== false,
      type,
      expiresAt,
      neverExpires: expiresAt === 0 || type === "system_user",
      scopes: data.scopes,
    };
  } catch {
    return null;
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
  error?: {
    message?: string;
    error_user_title?: string;
    error_user_msg?: string;
    error_subcode?: number;
  };
}

function formatGraphError(
  payload: GraphErrorPayload,
  status: number,
  fallbackPrefix: string
): string {
  const err = payload.error;
  if (!err) return `${fallbackPrefix} (${status})`;
  const detail = [err.error_user_title, err.error_user_msg]
    .filter(Boolean)
    .join(": ");
  if (detail) {
    return err.message ? `${err.message} — ${detail}` : detail;
  }
  return err.message
    ? `${err.message}${err.error_subcode ? ` (subcode ${err.error_subcode})` : ""}`
    : `${fallbackPrefix} (${status})`;
}

async function trackedMetaJsonFetch<T>(
  url: string,
  init: RequestInit,
  fallbackPrefix: string
): Promise<T> {
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  const method = init.method ?? "GET";
  try {
    const res = await fetch(url, init);
    const json = (await res.json()) as T & GraphErrorPayload;
    const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;
    const isError = !res.ok || Boolean(json.error);
    const errorMessage = isError ? formatGraphError(json, res.status, fallbackPrefix) : undefined;
    recordMetaApiCall({
      urlOrPath: url,
      method,
      statusCode: res.status,
      latencyMs: elapsed,
      isError,
      errorMessage,
      headers: res.headers,
    });
    if (isError) {
      throw new Error(errorMessage);
    }
    return json;
  } catch (err) {
    if (err instanceof TypeError) {
      const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;
      recordMetaApiCall({
        urlOrPath: url,
        method,
        statusCode: 0,
        latencyMs: elapsed,
        isError: true,
        errorMessage: err.message,
      });
    }
    throw err;
  }
}

async function graphGet<T>(path: string, accessToken: string): Promise<T> {
  const url = `https://graph.facebook.com/${META_GRAPH_VERSION}/${path}`;
  return trackedMetaJsonFetch<T>(
    url,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    "Meta Graph API error"
  );
}

interface PaginatedGraphResponse<T> {
  data?: T[];
  paging?: { next?: string };
}

async function graphGetPaginated<T>(
  path: string,
  accessToken: string,
  maxPages = 5
): Promise<T[]> {
  const all: T[] = [];
  let first = await graphGet<PaginatedGraphResponse<T>>(path, accessToken);
  if (first.data) all.push(...first.data);

  let nextUrl = first.paging?.next;
  let pageCount = 1;
  while (nextUrl && pageCount < maxPages) {
    const parsed = new URL(nextUrl);
    parsed.searchParams.delete("access_token");
    const json = await trackedMetaJsonFetch<PaginatedGraphResponse<T>>(
      parsed.toString(),
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      "Meta Graph API pagination error"
    );
    if (json.data) all.push(...json.data);
    nextUrl = json.paging?.next;
    pageCount += 1;
    first = json;
  }

  return all;
}

async function graphPost<T = { id?: string; success?: boolean }>(
  objectId: string,
  params: Record<string, string>,
  accessToken: string
): Promise<T> {
  const body = new URLSearchParams({
    ...params,
    access_token: accessToken,
  });
  return trackedMetaJsonFetch<T>(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${objectId}`,
    {
      method: "POST",
      body,
    },
    "Meta Graph API update error"
  );
}

export async function updateMetaObjectOnGraph(
  objectId: string,
  patch: { name?: string; status?: "Active" | "Paused" | "Draft"; dailyBudgetMajor?: number },
  accessToken: string
): Promise<void> {
  const params: Record<string, string> = {};
  if (typeof patch.name === "string" && patch.name.trim()) {
    params.name = patch.name.trim();
  }
  if (patch.status === "Active" || patch.status === "Paused") {
    params.status = patch.status === "Active" ? "ACTIVE" : "PAUSED";
  }
  if (typeof patch.dailyBudgetMajor === "number" && patch.dailyBudgetMajor > 0) {
    params.daily_budget = String(Math.round(patch.dailyBudgetMajor * 100));
  }
  if (Object.keys(params).length === 0) return;
  await graphPost(objectId, params, accessToken);
}

export async function deleteMetaObjectOnGraph(
  objectId: string,
  accessToken: string
): Promise<void> {
  await trackedMetaJsonFetch<{ success?: boolean }>(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(objectId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    "Meta Graph API delete error"
  );
}

interface RawAdAccount {
  id: string;
  account_id?: string;
  name?: string;
  currency?: string;
  timezone_name?: string;
  account_status?: number;
  disable_reason?: number;
  spend_cap?: string;
  balance?: string;
  is_prepay_account?: boolean;
  funding_source_details?: {
    id?: string;
    display_string?: string;
    type?: number;
  };
  business?: { id?: string; name?: string };
  insights?: {
    data?: Array<{ spend?: string }>;
  };
}

function parseFundingDisplayAmount(display?: string): number | undefined {
  if (!display) return undefined;
  // Match amounts in strings like "Available balance (₹1,250.50)" or "Prepaid ₹500.00"
  const match = display.match(/(?:₹|INR|\$|USD|€|EUR|£|GBP|AED)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i);
  if (!match?.[1]) return undefined;
  const num = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(num) ? roundCurrency(num) : undefined;
}

function extractAccountFunds(raw: RawAdAccount): MetaAccountFundsInfo {
  const balanceMinor = Number(raw.balance ?? 0);
  const balance = Number.isFinite(balanceMinor) ? roundCurrency(balanceMinor / 100) : 0;
  const isPrepayAccount = Boolean(raw.is_prepay_account);
  const fundingSourceDisplay = raw.funding_source_details?.display_string?.trim() || undefined;
  const parsedFund = parseFundingDisplayAmount(fundingSourceDisplay);
  const adsFund =
    parsedFund !== undefined
      ? parsedFund
      : isPrepayAccount && balance < 0
        ? roundCurrency(Math.abs(balance))
        : undefined;
  const spendCapMinor = Number(raw.spend_cap ?? 0);

  return {
    adsFund,
    balance,
    isPrepayAccount,
    fundingSourceDisplay,
    accountStatusCode: raw.account_status,
    monthlySpendCap:
      Number.isFinite(spendCapMinor) && spendCapMinor > 0
        ? roundCurrency(spendCapMinor / 100)
        : undefined,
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
  const spend30d = roundCurrency(Number(raw.insights?.data?.[0]?.spend ?? 0));
  const statusLabel = raw.account_status === 1 ? "Active" : "Attention Required";
  const funds = extractAccountFunds(raw);
  return {
    id: raw.id.startsWith("act_") ? raw.id : `act_${raw.account_id ?? raw.id}`,
    name: raw.name?.trim() || `Ad Account ${raw.account_id ?? raw.id}`,
    businessPortfolio: raw.business?.name?.trim() || "Meta Ads Portfolio",
    currency: formatMetaCurrency(raw.currency),
    timezone: raw.timezone_name || "UTC",
    spend30d,
    monthlySpendCap:
      Number.isFinite(spendCapMinor) && spendCapMinor > 0
        ? roundCurrency(spendCapMinor / 100)
        : 250000,
    accountStatusLabel: statusLabel,
    adsFund: funds.adsFund,
    balance: funds.balance,
    isPrepayAccount: funds.isPrepayAccount,
    fundingSourceDisplay: funds.fundingSourceDisplay,
    accountStatusCode: funds.accountStatusCode,
  };
}

export async function fetchMetaAccountFunds(
  adAccountId: string,
  accessToken: string
): Promise<MetaAccountFundsInfo> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const raw = await graphGet<RawAdAccount>(
    `${cleanAccountId}?fields=id,account_id,account_status,disable_reason,spend_cap,balance,is_prepay_account,funding_source_details`,
    accessToken
  );
  return extractAccountFunds(raw);
}

export async function fetchMetaDiscovery(accessToken: string): Promise<{
  accounts: DiscoveredMetaAccount[];
  pages: DiscoveredMetaPage[];
}> {
  const [accountsRes, pagesRes] = await Promise.all([
    graphGet<{ data?: RawAdAccount[] }>(
      "me/adaccounts?fields=id,account_id,name,currency,timezone_name,account_status,disable_reason,spend_cap,balance,is_prepay_account,funding_source_details,insights.date_preset(last_30d){spend}&limit=50",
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
      `${cleanId}?fields=id,account_id,name,currency,timezone_name,account_status,disable_reason,spend_cap,balance,is_prepay_account,funding_source_details,insights.date_preset(last_30d){spend}`,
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

const FORM_LEAD_ACTIONS = [
  "lead",
  "onsite_conversion.lead_grouped",
  "leadgen_grouped",
  "onsite_web_lead",
  "onsite_conversion.lead",
  "offsite_conversion.fb_pixel_lead",
  "offsite_conversion.fb_pixel_complete_registration",
  "complete_registration",
  "contact_total",
] as const;

const CALL_PLACED_ACTIONS = [
  "click_to_call_native_call_placed",
  "call_placed",
  "onsite_conversion.call_placed",
  "onsite_conversion.messaging_call_placed",
  "onsite_conversion.messaging_user_call_placed",
  "click_to_call_call_confirm",
  "call_confirm_grouped",
  "onsite_conversion.messaging_call_confirm",
] as const;

const CALL_CLICK_FALLBACK_ACTIONS = ["click_to_call"] as const;

const CALL_20S_ACTIONS = [
  "click_to_call_native_20s_call_connect",
  "offsite_lead_add_20_s_calls",
] as const;

const CALL_60S_ACTIONS = ["click_to_call_native_60s_call_connect"] as const;

const MESSAGING_CONVERSATION_STARTED_ACTIONS = [
  "onsite_conversion.messaging_conversation_started_7d",
  "onsite_conversion.messaging_conversation_started_1d",
  "onsite_conversion.messaging_conversation_started",
] as const;

const MESSAGING_CONNECTION_FALLBACK_ACTIONS = [
  "onsite_conversion.total_messaging_connection",
  "onsite_conversion.messaging_first_reply",
] as const;

const MESSAGING_ENGAGED_ACTIONS = [
  "onsite_conversion.messaging_user_depth_3_message_send",
  "onsite_conversion.messaging_user_depth_2_message_send",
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

function pickMaxActionCount(
  actions: RawInsight["actions"],
  candidates: readonly string[],
  fallbackPattern?: RegExp
): number {
  if (!actions || actions.length === 0) return 0;
  let best = 0;

  for (const actionType of candidates) {
    const match = actions.find((a) => a.action_type === actionType);
    const val = Math.round(Number(match?.value ?? 0)) || 0;
    if (val > best) best = val;
  }

  if (fallbackPattern) {
    for (const action of actions) {
      if (action.action_type && fallbackPattern.test(action.action_type)) {
        const val = Math.round(Number(action.value ?? 0)) || 0;
        if (val > best) best = val;
      }
    }
  }

  return best;
}

function extractLeadAndPurchaseCounts(
  actions?: RawInsight["actions"],
  options?: { optimizationGoal?: string; cta?: string; aggregateAccountLevel?: boolean }
) {
  const formLeads = pickActionCount(
    actions,
    FORM_LEAD_ACTIONS,
    /(?:^|\.)(?:lead|leadgen.*|.*_lead|lead_grouped)$/i
  );
  const callsPlaced =
    pickMaxActionCount(
      actions,
      CALL_PLACED_ACTIONS,
      /(?:^|\.)(?:.*call_placed.*|.*call_confirm.*)$/i
    ) || pickActionCount(actions, CALL_CLICK_FALLBACK_ACTIONS);
  const calls20s = pickMaxActionCount(actions, CALL_20S_ACTIONS);
  const calls60s = pickMaxActionCount(actions, CALL_60S_ACTIONS);
  const messagingStarted =
    pickMaxActionCount(
      actions,
      MESSAGING_CONVERSATION_STARTED_ACTIONS,
      /(?:^|\.)messaging_conversation_started(?:_\d+d)?$/i
    ) || pickMaxActionCount(actions, MESSAGING_CONNECTION_FALLBACK_ACTIONS);
  const messagingEngaged = pickMaxActionCount(actions, MESSAGING_ENGAGED_ACTIONS);

  const goal = (options?.optimizationGoal ?? "").toUpperCase();
  const cta = (options?.cta ?? "").toUpperCase();

  let leads = 0;
  let qualifiedLeads = 0;

  if (goal === "QUALITY_CALL" || cta === "CALL_NOW") {
    leads = callsPlaced || formLeads || messagingStarted;
    qualifiedLeads = calls20s;
  } else if (
    goal === "CONVERSATIONS" ||
    goal === "REPLIES" ||
    cta === "WHATSAPP_MESSAGE" ||
    cta === "MESSAGE_PAGE"
  ) {
    leads = messagingStarted || formLeads || callsPlaced;
    qualifiedLeads = messagingEngaged;
  } else if (options?.aggregateAccountLevel) {
    const directChannelSum = callsPlaced + messagingStarted;
    leads = directChannelSum > formLeads ? directChannelSum : formLeads || directChannelSum;
    qualifiedLeads = calls20s + messagingEngaged;
  } else {
    // Pick the dominant conversion channel so stray pixel/form events don't mask Call or WhatsApp results
    if (callsPlaced >= formLeads && callsPlaced >= messagingStarted && callsPlaced > 0) {
      leads = callsPlaced;
      qualifiedLeads = calls20s;
    } else if (messagingStarted >= formLeads && messagingStarted > 0) {
      leads = messagingStarted;
      qualifiedLeads = messagingEngaged;
    } else {
      leads = formLeads;
    }
  }

  const purchases = pickActionCount(actions, PURCHASE_ACTION_PRIORITY);
  return { leads, qualifiedLeads, calls60s, purchases };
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

interface RawLevelInsight extends RawInsight {
  campaign_id?: string;
  adset_id?: string;
  ad_id?: string;
}

function buildInsightsQueryParam(dateRange?: DateRangeSelection): string {
  const { since, until } = resolveDateWindow(dateRange ?? { preset: "last_30d" });
  return `time_range=${encodeURIComponent(JSON.stringify({ since, until }))}&use_unified_attribution_setting=true`;
}

function computeRoas(spent: number, actionValues?: RawInsight["action_values"]): number {
  if (spent <= 0 || !actionValues?.length) return 0;
  const purchaseVal = Number(
    actionValues.find(
      (v) =>
        v.action_type === "purchase" ||
        v.action_type === "offsite_conversion.fb_pixel_purchase"
    )?.value ?? 0
  );
  return purchaseVal > 0 ? Math.round((purchaseVal / spent) * 10) / 10 : 0;
}

function isLiveMetaEntity(effectiveStatus?: string, status?: string): boolean {
  const normalized = (effectiveStatus ?? status ?? "").toUpperCase();
  return normalized !== "DELETED" && normalized !== "ARCHIVED";
}

async function fetchMetaCampaignsInternal(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<{ campaigns: Campaign[]; insightsByCampaignId: Map<string, RawInsight> }> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const windowParam = buildInsightsQueryParam(dateRange);
  const [rawCampaigns, campaignInsights] = await Promise.all([
    graphGetPaginated<RawCampaign>(
      `${cleanAccountId}/campaigns?fields=id,name,objective,buying_type,status,effective_status,daily_budget,lifetime_budget,bid_strategy,special_ad_categories&limit=50`,
      accessToken
    ),
    graphGetPaginated<RawLevelInsight>(
      `${cleanAccountId}/insights?level=campaign&fields=campaign_id,spend,impressions,reach,clicks,ctr,cpm,cpc,frequency,actions,action_values&limit=200&${windowParam}`,
      accessToken
    ),
  ]);

  const insightsByCampaignId = new Map<string, RawInsight>();
  for (const row of campaignInsights) {
    if (row.campaign_id) {
      insightsByCampaignId.set(row.campaign_id, row);
    }
  }

  const campaigns = rawCampaigns
    .filter((raw) => isLiveMetaEntity(raw.effective_status, raw.status))
    .map((raw) => {
      const objective = mapMetaObjective(raw.objective);
      const insight = insightsByCampaignId.get(raw.id);
      const spent = roundCurrency(Number(insight?.spend ?? 0));
      const impressions = Math.round(Number(insight?.impressions ?? 0)) || 0;
      const reach = Math.round(Number(insight?.reach ?? 0)) || 0;
      const clicks = Math.round(Number(insight?.clicks ?? 0)) || 0;
      const ctr = roundCurrency(Number(insight?.ctr ?? 0));
      const cpm = roundCurrency(Number(insight?.cpm ?? 0));
      const cpc = roundCurrency(Number(insight?.cpc ?? 0));
      const frequency = Math.round((Number(insight?.frequency ?? 0) || 0) * 10) / 10;

      const { leads, qualifiedLeads, calls60s, purchases } = extractLeadAndPurchaseCounts(
        insight?.actions
      );
      const results = objective === "Sales" ? purchases : leads || purchases;
      const cpl = calculateCpl(spent, results);
      const qualifiedResults = objective === "Sales" ? undefined : qualifiedLeads || undefined;
      const qualifiedCpl =
        qualifiedResults && qualifiedResults > 0 ? calculateCpl(spent, qualifiedResults) : undefined;
      const roas = computeRoas(spent, insight?.action_values);

      const dailyBudgetMinor = Number(raw.daily_budget ?? 0);
      const lifetimeBudgetMinor = Number(raw.lifetime_budget ?? 0);
      const dailyBudget =
        dailyBudgetMinor > 0
          ? roundCurrency(dailyBudgetMinor / 100)
          : lifetimeBudgetMinor > 0
            ? roundCurrency(lifetimeBudgetMinor / 100)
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
        budgetType: raw.daily_budget ? ("Daily Budget" as const) : ("Lifetime Budget" as const),
        dailyBudget,
        cboEnabled: Boolean(raw.daily_budget || raw.lifetime_budget),
        bidStrategy: raw.bid_strategy || "Lowest Cost",
        spent,
        results,
        resultsUnit:
          objective === "Sales"
            ? ("Sales" as const)
            : objective === "Leads"
              ? ("Leads" as const)
              : ("Conv." as const),
        cpl,
        roas,
        frequency,
        cpm,
        cpc,
        ctr,
        impressions,
        reach,
        clicks,
        qualifiedResults,
        qualifiedCpl,
        calls60s: calls60s || undefined,
      };
    });

  return { campaigns, insightsByCampaignId };
}

export async function fetchMetaCampaigns(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<Campaign[]> {
  const { campaigns } = await fetchMetaCampaignsInternal(
    adAccountId,
    clientId,
    clientName,
    accessToken,
    dateRange
  );
  return campaigns;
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
    geo_locations?: { countries?: string[]; regions?: Array<{ name?: string }>; cities?: Array<{ name?: string }> };
    publisher_platforms?: string[];
    facebook_positions?: string[];
    instagram_positions?: string[];
    device_platforms?: string[];
    excluded_custom_audiences?: unknown[];
    flexible_spec?: unknown[];
  };
  insights?: { data?: RawInsight[] };
}

export async function fetchMetaAdSets(
  adAccountId: string,
  clientId: string,
  clientName: string,
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<AdSet[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const windowParam = buildInsightsQueryParam(dateRange);
  const [rawAdSets, adSetInsights] = await Promise.all([
    graphGetPaginated<RawAdSet>(
      `${cleanAccountId}/adsets?fields=id,name,campaign_id,campaign{id,name},status,effective_status,daily_budget,optimization_goal,targeting&limit=100`,
      accessToken
    ),
    graphGetPaginated<RawLevelInsight>(
      `${cleanAccountId}/insights?level=adset&fields=adset_id,spend,reach,impressions,clicks,ctr,actions&limit=250&${windowParam}`,
      accessToken
    ),
  ]);

  const insightsByAdSetId = new Map<string, RawInsight>();
  for (const row of adSetInsights) {
    if (row.adset_id) {
      insightsByAdSetId.set(row.adset_id, row);
    }
  }

  return rawAdSets
    .filter((raw) => isLiveMetaEntity(raw.effective_status, raw.status))
    .map((raw) => {
    const insight = insightsByAdSetId.get(raw.id);
    const spent = roundCurrency(Number(insight?.spend ?? 0));
    const reach = Math.round(Number(insight?.reach ?? 0)) || 0;
    const impressions = Math.round(Number(insight?.impressions ?? 0)) || 0;
    const clicks = Math.round(Number(insight?.clicks ?? 0)) || 0;
    const ctr = roundCurrency(Number(insight?.ctr ?? 0));
    const { leads, qualifiedLeads, purchases } = extractLeadAndPurchaseCounts(insight?.actions, {
      optimizationGoal: raw.optimization_goal,
    });
    const results = leads || purchases;
    const cpl = calculateCpl(spent, results);
    const qualifiedResults = qualifiedLeads || undefined;
    const qualifiedCpl =
      qualifiedResults && qualifiedResults > 0 ? calculateCpl(spent, qualifiedResults) : undefined;

    const geoParts = [
      ...(raw.targeting?.geo_locations?.cities?.map((c) => c.name).filter(Boolean) ?? []),
      ...(raw.targeting?.geo_locations?.regions?.map((r) => r.name).filter(Boolean) ?? []),
      ...(raw.targeting?.geo_locations?.countries ?? []),
    ];
    const countries = geoParts.join(", ") || "All Locations";
    const ageRange = `${raw.targeting?.age_min ?? 18}–${raw.targeting?.age_max ?? 65}+`;
    const genderCode = raw.targeting?.genders?.[0];
    const gender = genderCode === 1 ? "Men" : genderCode === 2 ? "Women" : "All";
    const platforms = raw.targeting?.publisher_platforms ?? [];
    const fbPos = raw.targeting?.facebook_positions ?? [];
    const igPos = raw.targeting?.instagram_positions ?? [];
    const devices = raw.targeting?.device_platforms ?? [];
    let placement = platforms.join(", ") || "Advantage+ Placements";
    if (platforms.length > 0) {
      const hasFb = platforms.includes("facebook");
      const hasIg = platforms.includes("instagram");
      const channelLabel =
        hasFb && hasIg
          ? "FB & IG"
          : hasFb
            ? devices.includes("mobile") && !devices.includes("desktop")
              ? "Facebook Mobile"
              : "Facebook"
            : hasIg
              ? "Instagram"
              : platforms.join(", ");
      const posList = Array.from(new Set([...fbPos, ...igPos]));
      placement = posList.length > 0 ? `${channelLabel} (${posList.join(", ")})` : channelLabel;
    }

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
      dailyBudget: roundCurrency((Number(raw.daily_budget ?? 0) || 0) / 100),
      spent,
      reach,
      impressions,
      clicks,
      results,
      resultsLabel: purchases > 0 && leads === 0 ? "Sales" : "Leads",
      cpl,
      ctr,
      qualifiedResults,
      qualifiedCpl,
      excludedAudiencesCount: (raw.targeting?.excluded_custom_audiences ?? []).length,
      interestsCount: (raw.targeting?.flexible_spec ?? []).length,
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
        call_to_action?: { type?: string; value?: { link?: string } };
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
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<AdCreative[]> {
  const { ads } = await fetchMetaAdsInternal(
    adAccountId,
    clientId,
    clientName,
    pages,
    accessToken,
    dateRange
  );
  return ads;
}

async function fetchMetaAdsInternal(
  adAccountId: string,
  clientId: string,
  clientName: string,
  pages: DiscoveredMetaPage[],
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<{ ads: AdCreative[]; insightsByAdId: Map<string, RawInsight> }> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const windowParam = buildInsightsQueryParam(dateRange);
  const [rawAds, adInsights] = await Promise.all([
    graphGetPaginated<RawAd>(
      `${cleanAccountId}/ads?fields=id,name,adset_id,adset{id,name},campaign_id,campaign{id,name},status,effective_status,creative{id,title,body,call_to_action_type,video_id,object_story_spec}&limit=100`,
      accessToken
    ),
    graphGetPaginated<RawLevelInsight>(
      `${cleanAccountId}/insights?level=ad&fields=ad_id,spend,impressions,clicks,ctr,actions&limit=250&${windowParam}`,
      accessToken
    ),
  ]);

  const insightsByAdId = new Map<string, RawInsight>();
  for (const row of adInsights) {
    if (row.ad_id) {
      insightsByAdId.set(row.ad_id, row);
    }
  }

  const primaryPage = pages[0];

  const ads: AdCreative[] = rawAds
    .filter((raw) => isLiveMetaEntity(raw.effective_status, raw.status))
    .map((raw) => {
    const insight = insightsByAdId.get(raw.id);
    const spent = roundCurrency(Number(insight?.spend ?? 0));
    const impressions = Math.round(Number(insight?.impressions ?? 0)) || 0;
    const clicks = Math.round(Number(insight?.clicks ?? 0)) || 0;
    const ctr = roundCurrency(Number(insight?.ctr ?? 0));
    const story = raw.creative?.object_story_spec;
    const { leads, purchases } = extractLeadAndPurchaseCounts(insight?.actions, {
      cta: raw.creative?.call_to_action_type || story?.video_data?.call_to_action?.type,
    });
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
        story?.link_data?.call_to_action?.value?.link ||
        story?.video_data?.call_to_action?.value?.link ||
        story?.link_data?.link ||
        "",
      cta:
        raw.creative?.call_to_action_type ||
        story?.video_data?.call_to_action?.type ||
        "LEARN_MORE",
    };
  });

  return { ads, insightsByAdId };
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
        `${page.id}/leadgen_forms?fields=id,name&limit=25`,
        page.accessToken
      );

      for (const form of (formsRes.data ?? []).slice(0, 10)) {
        try {
          const leadsRes = await graphGet<{ data?: RawLeadRecord[] }>(
            `${form.id}/leads?fields=id,created_time,campaign_name,ad_name,field_data&limit=100`,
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

interface RawDailyInsight extends RawInsight {
  date_start?: string;
}

export async function fetchMetaDailyTrend(
  adAccountId: string,
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<DailyMetricPoint[]> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const windowParam = buildInsightsQueryParam(dateRange);
  const res = await graphGet<{ data?: RawDailyInsight[] }>(
    `${cleanAccountId}/insights?level=account&time_increment=1&fields=date_start,spend,impressions,reach,clicks,actions,action_values&limit=400&${windowParam}`,
    accessToken
  );

  return (res.data ?? [])
    .filter((row) => Boolean(row.date_start))
    .sort((a, b) => (a.date_start ?? "").localeCompare(b.date_start ?? ""))
    .map((row) => {
      const isoDate = row.date_start ?? "";
      const spend = roundCurrency(Number(row.spend ?? 0));
      const { leads, purchases } = extractLeadAndPurchaseCounts(row.actions, {
        aggregateAccountLevel: true,
      });
      const resultCount = leads || purchases;
      return {
        isoDate,
        date: formatShortDate(isoDate),
        spend,
        leads: resultCount,
        cpl: calculateCpl(spend, resultCount),
        roas: computeRoas(spend, row.action_values),
        reach: Math.round(Number(row.reach ?? 0)) || 0,
        impressions: Math.round(Number(row.impressions ?? 0)) || 0,
      };
    });
}

export async function fetchMetaPreviousPeriodSummary(
  adAccountId: string,
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<PeriodSummaryMetrics | null> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const { prevSince, prevUntil } = resolveDateWindow(dateRange ?? { preset: "last_30d" });
  const timeRangeParam = encodeURIComponent(JSON.stringify({ since: prevSince, until: prevUntil }));
  const res = await graphGet<{ data?: RawInsight[] }>(
    `${cleanAccountId}/insights?level=account&fields=spend,impressions,reach,clicks,actions,action_values&time_range=${timeRangeParam}&use_unified_attribution_setting=true`,
    accessToken
  );

  const row = res.data?.[0];
  if (!row) {
    return { spend: 0, leads: 0, cpl: 0, impressions: 0, reach: 0, clicks: 0, roas: 0 };
  }
  const spend = roundCurrency(Number(row.spend ?? 0));
  const { leads, purchases } = extractLeadAndPurchaseCounts(row.actions, {
    aggregateAccountLevel: true,
  });
  const resultCount = leads || purchases;
  return {
    spend,
    leads: resultCount,
    cpl: calculateCpl(spend, resultCount),
    impressions: Math.round(Number(row.impressions ?? 0)) || 0,
    reach: Math.round(Number(row.reach ?? 0)) || 0,
    clicks: Math.round(Number(row.clicks ?? 0)) || 0,
    roas: computeRoas(spend, row.action_values),
  };
}

export async function fetchAllMetaAccountData(
  adAccountId: string,
  clientId: string,
  clientName: string,
  pages: DiscoveredMetaPage[],
  accessToken: string,
  dateRange?: DateRangeSelection
): Promise<FullMetaSyncResult> {
  let adSetsSynced = true;
  let adsSynced = true;

  // Let primary campaign fetch surface auth/token errors instead of reporting 0 results
  const [campaignResult, adSets, adsResult, mediaAssets, leads, dailyTrend, prevPeriodSummary, accountFunds] =
    await Promise.all([
      fetchMetaCampaignsInternal(adAccountId, clientId, clientName, accessToken, dateRange),
      fetchMetaAdSets(adAccountId, clientId, clientName, accessToken, dateRange).catch(() => {
        adSetsSynced = false;
        return [];
      }),
      fetchMetaAdsInternal(adAccountId, clientId, clientName, pages, accessToken, dateRange).catch(
        () => {
          adsSynced = false;
          return { ads: [] as AdCreative[], insightsByAdId: new Map<string, RawInsight>() };
        }
      ),
      fetchMetaMediaAssets(adAccountId, clientId, clientName, accessToken).catch(() => []),
      fetchMetaPageLeads(pages, clientId, clientName).catch(() => []),
      fetchMetaDailyTrend(adAccountId, accessToken, dateRange).catch(() => []),
      fetchMetaPreviousPeriodSummary(adAccountId, accessToken, dateRange).catch(() => null),
      fetchMetaAccountFunds(adAccountId, accessToken).catch(() => null),
    ]);

  const { campaigns, insightsByCampaignId } = campaignResult;
  const { ads, insightsByAdId } = adsResult;

  const adSetBudgetByCampaign = new Map<string, number>();
  const adSetGoalByCampaign = new Map<string, string>();
  const adSetGoalById = new Map<string, string>();
  for (const adSet of adSets) {
    if (adSet.dailyBudget > 0) {
      adSetBudgetByCampaign.set(
        adSet.campaignId,
        roundCurrency((adSetBudgetByCampaign.get(adSet.campaignId) ?? 0) + adSet.dailyBudget)
      );
    }
    if (adSet.optimizationGoal) {
      adSetGoalById.set(adSet.id, adSet.optimizationGoal);
      if (!adSetGoalByCampaign.has(adSet.campaignId)) {
        adSetGoalByCampaign.set(adSet.campaignId, adSet.optimizationGoal);
      }
    }
  }

  const adCtaByCampaign = new Map<string, string>();
  for (const ad of ads) {
    if (ad.cta && !adCtaByCampaign.has(ad.campaignId)) {
      adCtaByCampaign.set(ad.campaignId, ad.cta);
    }
  }

  const enrichedAds = ads.map((ad) => {
    const optimizationGoal = adSetGoalById.get(ad.adSetId);
    const insight = insightsByAdId.get(ad.id);
    if (!optimizationGoal || !insight?.actions) return ad;
    const { leads: adLeads, purchases } = extractLeadAndPurchaseCounts(insight.actions, {
      optimizationGoal,
      cta: ad.cta,
    });
    return {
      ...ad,
      leads: adLeads || purchases,
    };
  });

  const enrichedCampaigns = campaigns.map((c) => {
    const optimizationGoal = c.optimizationGoal ?? adSetGoalByCampaign.get(c.id);
    const cta = adCtaByCampaign.get(c.id);
    const dailyBudget = c.dailyBudget > 0 ? c.dailyBudget : (adSetBudgetByCampaign.get(c.id) ?? 0);
    const insight = insightsByCampaignId.get(c.id);

    if (insight?.actions && (optimizationGoal || cta)) {
      const { leads: campLeads, qualifiedLeads, calls60s, purchases } =
        extractLeadAndPurchaseCounts(insight.actions, { optimizationGoal, cta });
      const results = c.objective === "Sales" ? purchases : campLeads || purchases;
      const cpl = calculateCpl(c.spent, results);
      const qualifiedResults = c.objective === "Sales" ? undefined : qualifiedLeads || undefined;
      const qualifiedCpl =
        qualifiedResults && qualifiedResults > 0
          ? calculateCpl(c.spent, qualifiedResults)
          : undefined;
      return {
        ...c,
        dailyBudget,
        ...(optimizationGoal ? { optimizationGoal } : {}),
        results,
        cpl,
        qualifiedResults,
        qualifiedCpl,
        calls60s: calls60s || c.calls60s,
      };
    }

    return {
      ...c,
      dailyBudget,
      ...(optimizationGoal ? { optimizationGoal } : {}),
    };
  });

  return {
    campaigns: enrichedCampaigns,
    adSets,
    ads: enrichedAds,
    mediaAssets,
    leads,
    dailyTrend,
    prevPeriodSummary,
    accountFunds,
    adSetsSynced,
    adsSynced,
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

export interface DiscoveredMetaLeadForm {
  id: string;
  name: string;
  status?: string;
}

export async function fetchMetaPageLeadForms(
  pageId: string,
  pageAccessToken: string
): Promise<DiscoveredMetaLeadForm[]> {
  const res = await graphGet<{ data?: Array<{ id: string; name?: string; status?: string }> }>(
    `${pageId}/leadgen_forms?fields=id,name,status&limit=25`,
    pageAccessToken
  );
  return (res.data ?? []).map((f) => ({
    id: f.id,
    name: f.name?.trim() || `Lead Form ${f.id}`,
    status: f.status,
  }));
}

export async function uploadMetaAdImage(
  adAccountId: string,
  file: Blob,
  filename: string,
  accessToken: string
): Promise<{ hash: string; url?: string }> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const form = new FormData();
  form.append("access_token", accessToken);
  form.append("filename", file, filename);

  const json = await trackedMetaJsonFetch<{
    images?: Record<string, { hash?: string; url?: string }>;
  }>(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${cleanAccountId}/adimages`,
    {
      method: "POST",
      body: form,
    },
    "Meta Ad Image upload error"
  );
  const firstEntry = Object.values(json.images ?? {})[0];
  if (!firstEntry?.hash) {
    throw new Error("Meta did not return an image hash after uploading.");
  }
  return { hash: firstEntry.hash, url: firstEntry.url };
}

export async function uploadMetaAdVideo(
  adAccountId: string,
  file: Blob,
  title: string,
  accessToken: string
): Promise<{ videoId: string }> {
  const cleanAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const form = new FormData();
  form.append("access_token", accessToken);
  form.append("title", title);
  form.append("source", file, title);

  const json = await trackedMetaJsonFetch<{ id?: string }>(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${cleanAccountId}/advideos`,
    {
      method: "POST",
      body: form,
    },
    "Meta Ad Video upload error"
  );
  if (!json.id) {
    throw new Error("Meta did not return a video id after uploading.");
  }
  return { videoId: json.id };
}

function mapObjectiveToMetaApi(objective: CampaignObjective): string {
  switch (objective) {
    case "Leads":
      return "OUTCOME_LEADS";
    case "Sales":
      return "OUTCOME_SALES";
    case "Engagement":
      return "OUTCOME_ENGAGEMENT";
    case "Conversions":
    default:
      return "OUTCOME_SALES";
  }
}

const LEAD_FORM_COMPATIBLE_META_CTAS = new Set([
  "GET_QUOTE",
  "LEARN_MORE",
  "SIGN_UP",
  "APPLY_NOW",
  "DOWNLOAD",
  "GET_OFFER",
  "SUBSCRIBE",
  "BOOK_TRAVEL",
]);

function mapCtaToMetaApi(cta: string): string {
  switch (cta) {
    case "Call Now":
      return "CALL_NOW";
    case "Get Quote":
      return "GET_QUOTE";
    case "Sign Up":
      return "SIGN_UP";
    case "Shop Now":
      return "SHOP_NOW";
    case "Book Now":
      return "BOOK_NOW";
    case "Contact Us":
      return "CONTACT_US";
    case "Learn More":
    default:
      return "LEARN_MORE";
  }
}

function normalizePhoneNumberForMeta(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

function resolveMetaCtaType(
  cta: string,
  hasLeadForm: boolean
): { ctaType: string; adjustedFrom?: string } {
  const raw = mapCtaToMetaApi(cta);
  if (!hasLeadForm || LEAD_FORM_COMPATIBLE_META_CTAS.has(raw)) {
    return { ctaType: raw };
  }
  const fallback = raw === "CONTACT_US" ? "GET_QUOTE" : "LEARN_MORE";
  return { ctaType: fallback, adjustedFrom: cta };
}

function parseAgeBounds(ageRange: string): { age_min: number; age_max: number } {
  const nums = ageRange.match(/\d+/g)?.map(Number) ?? [];
  const ageMin = Math.max(18, Math.min(65, nums[0] || 21));
  const ageMax = Math.max(ageMin, Math.min(65, nums[1] || 55));
  return { age_min: ageMin, age_max: ageMax };
}

async function resolveMetaGeoLocations(
  locationsText: string | undefined,
  accessToken: string
): Promise<Record<string, unknown>> {
  const rawParts = (locationsText ?? "")
    .split(/[,|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (rawParts.length === 0 || (rawParts.length === 1 && /^india$/i.test(rawParts[0]))) {
    return { countries: ["IN"] };
  }

  const regions: Array<{ key: string }> = [];
  const cities: Array<{ key: string }> = [];
  const countries: string[] = [];

  for (const part of rawParts.slice(0, 5)) {
    if (/^india$/i.test(part)) {
      if (rawParts.length === 1) countries.push("IN");
      continue;
    }
    const normalized = part.replace(/^tamilnadu$/i, "Tamil Nadu");
    try {
      const res = await graphGet<{
        data?: Array<{
          key?: string;
          type?: string;
          country_code?: string;
        }>;
      }>(
        `search?type=adgeolocation&location_types=${encodeURIComponent(
          JSON.stringify(["region", "city", "country"])
        )}&q=${encodeURIComponent(normalized)}&limit=5`,
        accessToken
      );
      const matches = res.data ?? [];
      const preferred =
        matches.find((m) => m.country_code === "IN" && (m.type === "region" || m.type === "city")) ||
        matches.find((m) => m.country_code === "IN") ||
        matches[0];
      if (preferred?.key) {
        if (preferred.type === "region") regions.push({ key: preferred.key });
        else if (preferred.type === "city") cities.push({ key: preferred.key });
        else if (preferred.type === "country") countries.push(preferred.key);
      }
    } catch {
      // Ignore lookup failures and fall back below.
    }
  }

  if (regions.length > 0 || cities.length > 0 || countries.length > 0) {
    return {
      ...(regions.length > 0 ? { regions } : {}),
      ...(cities.length > 0 ? { cities } : {}),
      ...(countries.length > 0 ? { countries } : {}),
    };
  }
  return { countries: ["IN"] };
}

export interface PublishMetaCampaignResult {
  campaignId: string;
  adSetId?: string;
  creativeId?: string;
  adId?: string;
  uploadedMediaId?: string;
  warnings: string[];
}

export async function publishMetaCampaignBundle(params: {
  adAccountId: string;
  accessToken: string;
  blueprint: AiCampaignBlueprint;
  launchStatus: "PAUSED" | "ACTIVE";
  pageId?: string;
  instagramId?: string;
  leadFormId?: string;
  callPhoneNumber?: string;
  destinationUrl?: string;
  libraryMediaId?: string;
  uploadedFile?: File | null;
  videoThumbnailBlob?: Blob | null;
  startTimeIso?: string;
  endTimeIso?: string;
}): Promise<PublishMetaCampaignResult> {
  const cleanAccountId = params.adAccountId.startsWith("act_")
    ? params.adAccountId
    : `act_${params.adAccountId}`;
  const { blueprint, launchStatus, accessToken } = params;
  const warnings: string[] = [];

  const budgetMinor = String(Math.max(10000, Math.round(blueprint.campaign.dailyBudget * 100)));
  const specialCategory =
    blueprint.campaign.specialAdCategory &&
    blueprint.campaign.specialAdCategory !== "None"
      ? [blueprint.campaign.specialAdCategory.toUpperCase()]
      : [];

  const campaignParams: Record<string, string> = {
    name: blueprint.campaign.name,
    objective: mapObjectiveToMetaApi(blueprint.campaign.objective),
    status: launchStatus,
    special_ad_categories: JSON.stringify(specialCategory),
    buying_type: "AUCTION",
  };
  if (blueprint.campaign.cboEnabled) {
    if (blueprint.campaign.budgetType === "Lifetime Budget") {
      campaignParams.lifetime_budget = budgetMinor;
    } else {
      campaignParams.daily_budget = budgetMinor;
    }
    campaignParams.bid_strategy = "LOWEST_COST_WITHOUT_CAP";
  } else {
    campaignParams.is_adset_budget_sharing_enabled = "false";
  }

  const campRes = await graphPost<{ id?: string }>(
    `${cleanAccountId}/campaigns`,
    campaignParams,
    accessToken
  );
  if (!campRes.id) {
    throw new Error("Meta Ads API did not return a campaign ID.");
  }
  const campaignId = campRes.id;

  const normalizedPhone = params.callPhoneNumber?.trim()
    ? normalizePhoneNumberForMeta(params.callPhoneNumber)
    : "";
  const isPhoneCallCampaign =
    blueprint.campaign.objective === "Leads" && Boolean(normalizedPhone) && !params.leadFormId;
  const useLeadGenForm =
    blueprint.campaign.objective === "Leads" && Boolean(params.pageId && params.leadFormId);

  let adSetId: string | undefined;
  let creativeId: string | undefined;
  let adId: string | undefined;
  let uploadedMediaId: string | undefined;

  try {
    const { age_min, age_max } = parseAgeBounds(blueprint.adSet.ageRange);
    const geoLocations = await resolveMetaGeoLocations(
      blueprint.adSet.locations,
      accessToken
    );
    const targeting: Record<string, unknown> = {
      geo_locations: geoLocations,
      age_min,
      age_max,
      targeting_automation: { advantage_audience: 0 },
    };
    if (blueprint.adSet.gender === "Men") targeting.genders = [1];
    if (blueprint.adSet.gender === "Women") targeting.genders = [2];
    const placementLower = blueprint.adSet.placements.toLowerCase();
    if (isPhoneCallCampaign) {
      targeting.publisher_platforms = ["facebook"];
      targeting.facebook_positions = ["feed", "story"];
      targeting.device_platforms = ["mobile"];
    } else if (placementLower.includes("reels") && !placementLower.includes("feed")) {
      targeting.publisher_platforms = ["facebook", "instagram"];
      targeting.instagram_positions = ["reels", "story"];
      targeting.facebook_positions = ["facebook_reels", "story"];
    } else if (
      placementLower.includes("no audience network") ||
      placementLower.includes("feed") ||
      placementLower.includes("ig") ||
      placementLower.includes("facebook")
    ) {
      targeting.publisher_platforms = ["facebook", "instagram"];
      targeting.instagram_positions = ["stream", "reels", "story"];
      targeting.facebook_positions = ["feed", "facebook_reels", "story"];
    }

    const adSetParams: Record<string, string> = {
      name: blueprint.adSet.name,
      campaign_id: campaignId,
      status: launchStatus,
      billing_event: "IMPRESSIONS",
      optimization_goal: isPhoneCallCampaign
        ? "QUALITY_CALL"
        : useLeadGenForm
          ? "LEAD_GENERATION"
          : blueprint.adSet.optimizationGoal === "Conversions"
            ? "OFFSITE_CONVERSIONS"
            : "LINK_CLICKS",
      targeting: JSON.stringify(targeting),
    };
    if (isPhoneCallCampaign) {
      adSetParams.destination_type = "PHONE_CALL";
    } else if (useLeadGenForm) {
      adSetParams.destination_type = "ON_AD";
    }
    if (params.startTimeIso) {
      const parsedStart = new Date(params.startTimeIso);
      if (!Number.isNaN(parsedStart.getTime()) && parsedStart.getTime() > Date.now() + 60_000) {
        adSetParams.start_time = parsedStart.toISOString();
      }
    }
    if (blueprint.campaign.budgetType === "Lifetime Budget") {
      const durationDays =
        blueprint.adSet.recommendedSchedule?.recommendedDurationDays ?? 7;
      const baseMs = adSetParams.start_time
        ? new Date(adSetParams.start_time).getTime()
        : Date.now();
      const parsedEnd = params.endTimeIso
        ? new Date(params.endTimeIso)
        : new Date(baseMs + durationDays * 24 * 60 * 60 * 1000);
      if (!Number.isNaN(parsedEnd.getTime())) {
        adSetParams.end_time = parsedEnd.toISOString();
      }
    }
    if (!blueprint.campaign.cboEnabled) {
      if (blueprint.campaign.budgetType === "Lifetime Budget") {
        adSetParams.lifetime_budget = budgetMinor;
      } else {
        adSetParams.daily_budget = budgetMinor;
      }
      adSetParams.bid_strategy = "LOWEST_COST_WITHOUT_CAP";
    }
    if (params.pageId && (useLeadGenForm || isPhoneCallCampaign)) {
      adSetParams.promoted_object = JSON.stringify({ page_id: params.pageId });
    }

    const adSetRes = await graphPost<{ id?: string }>(
      `${cleanAccountId}/adsets`,
      adSetParams,
      accessToken
    );
    adSetId = adSetRes.id;
  } catch (err) {
    warnings.push(
      `Campaign created (${campaignId}), but Ad Set step needs review: ${err instanceof Error ? err.message : String(err)}`
    );
    return { campaignId, warnings };
  }

  if (!adSetId) {
    warnings.push(`Campaign created (${campaignId}), but Ad Set ID was not returned.`);
    return { campaignId, warnings };
  }

  try {
    let imageHash: string | undefined;
    let videoId: string | undefined;
    let videoThumbHash: string | undefined;

    if (params.uploadedFile) {
      if (params.uploadedFile.type.startsWith("video/")) {
        const vid = await uploadMetaAdVideo(
          cleanAccountId,
          params.uploadedFile,
          params.uploadedFile.name,
          accessToken
        );
        videoId = vid.videoId;
        uploadedMediaId = `vid_${vid.videoId}`;
        if (params.videoThumbnailBlob) {
          const thumb = await uploadMetaAdImage(
            cleanAccountId,
            params.videoThumbnailBlob,
            `${params.uploadedFile.name}_thumb.jpg`,
            accessToken
          ).catch(() => null);
          videoThumbHash = thumb?.hash;
        }
      } else if (params.uploadedFile.type.startsWith("image/")) {
        const img = await uploadMetaAdImage(
          cleanAccountId,
          params.uploadedFile,
          params.uploadedFile.name,
          accessToken
        );
        imageHash = img.hash;
        uploadedMediaId = `img_${img.hash}`;
      }
    } else if (params.libraryMediaId) {
      if (params.libraryMediaId.startsWith("vid_")) {
        videoId = params.libraryMediaId.slice(4);
      } else if (params.libraryMediaId.startsWith("img_")) {
        imageHash = params.libraryMediaId.slice(4);
      } else {
        warnings.push(
          "Selected Media Library item is a local placeholder without a Meta media ID; upload a media file to attach the Ad Creative automatically."
        );
      }
    }

    if (!params.pageId || (!videoId && !imageHash)) {
      warnings.push(
        `Campaign (${campaignId}) and Ad Set (${adSetId}) created in Meta. Attach a connected Facebook Page and Meta media file in Ads Manager to publish the Ad creative.`
      );
      return { campaignId, adSetId, uploadedMediaId, warnings };
    }

    const resolvedCta = isPhoneCallCampaign
      ? { ctaType: "CALL_NOW", adjustedFrom: undefined }
      : resolveMetaCtaType(blueprint.adCreative.cta, Boolean(params.leadFormId));
    const ctaType = resolvedCta.ctaType;
    if (resolvedCta.adjustedFrom) {
      warnings.push(
        `CTA "${resolvedCta.adjustedFrom}" is not supported with Meta Instant Lead Forms, so the ad was created with "${ctaType === "GET_QUOTE" ? "Get Quote" : "Learn More"}".`
      );
    }
    const fallbackUrl =
      params.destinationUrl?.trim() || `https://www.facebook.com/${params.pageId}`;
    const ctaValue = isPhoneCallCampaign
      ? { link: `tel:${normalizedPhone}` }
      : params.leadFormId
        ? { lead_gen_form_id: params.leadFormId }
        : { link: fallbackUrl };

    const objectStorySpec: Record<string, unknown> = {
      page_id: params.pageId,
      ...(!isPhoneCallCampaign && params.instagramId
        ? { instagram_user_id: params.instagramId }
        : {}),
    };

    if (videoId) {
      if (!videoThumbHash) {
        const thumbs = await graphGet<{ data?: Array<{ uri?: string }> }>(
          `${videoId}/thumbnails?fields=uri,is_preferred&limit=1`,
          accessToken
        ).catch(() => ({ data: [] }));
        const thumbUri = thumbs.data?.[0]?.uri;
        objectStorySpec.video_data = {
          video_id: videoId,
          ...(thumbUri ? { image_url: thumbUri } : {}),
          title: blueprint.adCreative.headline,
          message: blueprint.adCreative.primaryText,
          call_to_action: { type: ctaType, value: ctaValue },
        };
      } else {
        objectStorySpec.video_data = {
          video_id: videoId,
          image_hash: videoThumbHash,
          title: blueprint.adCreative.headline,
          message: blueprint.adCreative.primaryText,
          call_to_action: { type: ctaType, value: ctaValue },
        };
      }
    } else if (imageHash) {
      objectStorySpec.link_data = {
        image_hash: imageHash,
        link: fallbackUrl,
        message: blueprint.adCreative.primaryText,
        name: blueprint.adCreative.headline,
        call_to_action: { type: ctaType, value: ctaValue },
      };
    }

    const creativeRes = await graphPost<{ id?: string }>(
      `${cleanAccountId}/adcreatives`,
      {
        name: `${blueprint.adCreative.adName} Creative`,
        object_story_spec: JSON.stringify(objectStorySpec),
      },
      accessToken
    );
    creativeId = creativeRes.id;

    if (creativeId) {
      const adRes = await graphPost<{ id?: string }>(
        `${cleanAccountId}/ads`,
        {
          name: blueprint.adCreative.adName,
          adset_id: adSetId,
          creative: JSON.stringify({ creative_id: creativeId }),
          status: launchStatus,
        },
        accessToken
      );
      adId = adRes.id;
    }
  } catch (err) {
    warnings.push(
      `Campaign (${campaignId}) and Ad Set (${adSetId}) created in Meta, but Ad Creative/Ad needs review: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  return { campaignId, adSetId, creativeId, adId, uploadedMediaId, warnings };
}

export interface MetaAudienceSegmentRow {
  segment: string;
  reach: number;
  spend: number;
  leads: number;
  clicks: number;
  cpl: number;
  conversionRate: string;
}

export interface MetaAudienceBreakdownResult {
  segments: MetaAudienceSegmentRow[];
  igSpend: number;
  fbSpend: number;
  reelsStoriesReach: number;
  totalReach: number;
}

interface RawBreakdownInsightRow extends RawInsight {
  age?: string;
  gender?: string;
  publisher_platform?: string;
}

export async function fetchMetaAudienceBreakdowns(
  adAccountIds: string[],
  accessToken: string
): Promise<MetaAudienceBreakdownResult> {
  const segmentMap = new Map<
    string,
    { segment: string; reach: number; spend: number; leads: number; clicks: number }
  >();
  let igSpend = 0;
  let fbSpend = 0;
  let reelsStoriesReach = 0;
  let totalReach = 0;

  for (const rawId of adAccountIds.slice(0, 6)) {
    const accountId = rawId.startsWith("act_") ? rawId : `act_${rawId}`;
    const [ageGenderRes, platformRes] = await Promise.all([
      graphGet<{ data?: RawBreakdownInsightRow[] }>(
        `${accountId}/insights?fields=spend,impressions,reach,clicks,actions&breakdowns=age,gender&date_preset=last_30d&limit=50`,
        accessToken
      ).catch(() => ({ data: [] })),
      graphGet<{ data?: RawBreakdownInsightRow[] }>(
        `${accountId}/insights?fields=spend,reach&breakdowns=publisher_platform&date_preset=last_30d&limit=20`,
        accessToken
      ).catch(() => ({ data: [] })),
    ]);

    for (const row of ageGenderRes.data ?? []) {
      const age = row.age || "All";
      const gender =
        row.gender === "female" ? "Female" : row.gender === "male" ? "Male" : "All";
      const label = `${age} · ${gender}`;
      const cur = segmentMap.get(label) ?? {
        segment: label,
        reach: 0,
        spend: 0,
        leads: 0,
        clicks: 0,
      };
      const { leads } = extractLeadAndPurchaseCounts(row.actions);
      cur.reach += Number(row.reach ?? 0);
      cur.spend += Number(row.spend ?? 0);
      cur.leads += leads;
      cur.clicks += Number(row.clicks ?? 0);
      segmentMap.set(label, cur);
    }

    for (const row of platformRes.data ?? []) {
      const platform = (row.publisher_platform ?? "").toLowerCase();
      const spend = Number(row.spend ?? 0);
      const reach = Number(row.reach ?? 0);
      totalReach += reach;
      if (platform.includes("instagram")) {
        igSpend += spend;
        reelsStoriesReach += reach;
      } else if (platform.includes("facebook")) {
        fbSpend += spend;
      }
    }
  }

  const segments: MetaAudienceSegmentRow[] = Array.from(segmentMap.values())
    .map((s) => ({
      segment: s.segment,
      reach: s.reach,
      spend: Math.round(s.spend * 100) / 100,
      leads: s.leads,
      clicks: s.clicks,
      cpl: s.leads > 0 ? Math.round((s.spend / s.leads) * 100) / 100 : 0,
      conversionRate: s.clicks > 0 ? `${((s.leads / s.clicks) * 100).toFixed(1)}%` : "0.0%",
    }))
    .sort((a, b) => b.leads - a.leads || b.spend - a.spend);

  return {
    segments,
    igSpend,
    fbSpend,
    reelsStoriesReach,
    totalReach,
  };
}

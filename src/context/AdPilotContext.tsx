"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { getFirebaseServices, isFirebaseConfigured } from "@/lib/firebase/config";
import { useAuth } from "@/context/AuthContext";
import { recordAutomatedAuditRun } from "@/lib/telemetry/client";
import { evaluateAutomationRules } from "@/lib/automation/engine";
import type { PlatformInvoiceRecord } from "@/lib/admin/client";
import {
  buildLocalCampaignBlueprint,
  buildLocalLiveReply,
  buildWorkspaceAISnapshot,
  generateLiveRecommendations,
} from "@/lib/ai/engine";
import { resolveDateWindow } from "@/lib/date-range";
import {
  buildConnectedAssets,
  clearMetaSessionToken,
  deleteMetaObjectOnGraph,
  fetchAllMetaAccountData,
  getEnvMetaAppId,
  getMetaSessionPages,
  getMetaSessionToken,
  isMetaAuthError,
  saveMetaSessionPages,
  saveMetaSessionToken,
  updateMetaObjectOnGraph,
  type DiscoveredMetaAccount,
  type DiscoveredMetaPage,
  type FullMetaSyncResult,
  type MetaTokenInfo,
  type PeriodSummaryMetrics,
} from "@/lib/meta/client";
import { calculateCpl, formatINR, roundCurrency } from "@/lib/format";
import {
  INITIAL_AD_ACCOUNTS,
  INITIAL_AD_SETS,
  INITIAL_ADS,
  INITIAL_AI_THREADS,
  INITIAL_AUTOMATION_RULES,
  INITIAL_CAMPAIGNS,
  INITIAL_CLIENTS,
  INITIAL_EXECUTION_LOGS,
  INITIAL_FOLLOW_UPS,
  INITIAL_LEADS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PENDING_APPROVALS,
  INITIAL_PERMISSION_MATRIX,
  INITIAL_RECOMMENDATIONS,
  INITIAL_REPORTS,
  INITIAL_SCHEDULED_REPORTS,
  INITIAL_SECURITY_LOGS,
  INITIAL_TEAM,
} from "@/lib/seed-data";
import type {
  AdCreative,
  AdSet,
  AiCampaignBlueprint,
  AiCampaignBrief,
  AIChatThread,
  AIRecommendation,
  AppNotification,
  AutomationExecutionLog,
  AutomationRule,
  Campaign,
  Client,
  DailyMetricPoint,
  DateRangeSelection,
  GeneratedReport,
  Lead,
  LeadFollowUp,
  LeadStage,
  MediaAsset,
  MetaAdAccount,
  PendingApproval,
  PermissionMatrixRow,
  ScheduledReport,
  SecurityLog,
  TeamMember,
  WorkflowNode,
} from "@/lib/types";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "info" | "warning";
}

export interface WhatsAppAlertSettings {
  enabled: boolean;
  provider: "meta_cloud" | "webhook";
  phoneNumberId?: string;
  accessToken?: string;
  templateName?: string;
  templateLanguage?: string;
  webhookUrl?: string;
  recipientPhone?: string;
  notifyEveryNLeads?: number;
  includeLeadDetails?: boolean;
}

interface IntegrationSettings {
  autoSyncInsights: boolean;
  syncIntervalMinutes?: 1 | 5 | 15 | 30;
  instantLeadWebhook: boolean;
  webhookUrl: string;
  metaAppId?: string;
  metaAccessToken?: string;
  metaPages?: DiscoveredMetaPage[];
  metaTokenConnectedAt?: string;
  metaTokenExpiresAt?: number | null;
  metaTokenType?: "system_user" | "user" | "unknown";
  whatsappAlerts?: WhatsAppAlertSettings;
}

export interface WorkspacePreferences {
  currency: string;
  timezone: string;
  defaultSafetyMode: string;
  gstin?: string;
  billingEmail?: string;
  paymentMethodLabel?: string;
}

export interface NotificationPreferenceItem {
  id: string;
  label: string;
  email: boolean;
  inApp: boolean;
}

export type SubscriptionPlanId = "free" | "pro" | "agency";

export interface OrganizationQuotaInfo {
  status: string;
  seatLimit: number;
  metaAccountLimit: number;
  clientLimit: number;
  plan: string;
  planId: SubscriptionPlanId;
  name?: string;
}

function getDefaultPlanQuotas(planId?: SubscriptionPlanId): {
  seatLimit: number;
  metaAccountLimit: number;
  clientLimit: number;
  plan: string;
} {
  switch (planId) {
    case "free":
      return { seatLimit: 2, metaAccountLimit: 1, clientLimit: 1, plan: "Starter Tier" };
    case "pro":
      return { seatLimit: 10, metaAccountLimit: 5, clientLimit: 5, plan: "Pro Tier" };
    case "agency":
    default:
      return { seatLimit: 25, metaAccountLimit: 25, clientLimit: 25, plan: "Agency Suite" };
  }
}

interface PersistedState {
  selectedAgency?: string;
  workspacePreferences?: WorkspacePreferences;
  notificationPrefs?: NotificationPreferenceItem[];
  subscriptionPlan?: SubscriptionPlanId;
  clients: Client[];
  adAccounts: MetaAdAccount[];
  campaigns: Campaign[];
  adSets: AdSet[];
  ads: AdCreative[];
  mediaAssets: MediaAsset[];
  recommendations: AIRecommendation[];
  automationRules: AutomationRule[];
  pendingApprovals: PendingApproval[];
  executionLogs: AutomationExecutionLog[];
  leads: Lead[];
  followUps: LeadFollowUp[];
  aiThreads: AIChatThread[];
  teamMembers: TeamMember[];
  permissionMatrix: PermissionMatrixRow[];
  notifications: AppNotification[];
  securityLogs: SecurityLog[];
  reports: GeneratedReport[];
  scheduledReports: ScheduledReport[];
  integrationSettings: IntegrationSettings;
  appliedDiagnosticIds: string[];
  dailyTrendsByAccount?: Record<string, DailyMetricPoint[]>;
  prevPeriodSummaryByAccount?: Record<string, PeriodSummaryMetrics>;
}

const STORAGE_KEY = "adpilote_workspace_state_v1";
const THEME_KEY = "adpilote_theme_v1";

function getInitialPersistedState(): PersistedState {
  return {
    clients: INITIAL_CLIENTS,
    adAccounts: INITIAL_AD_ACCOUNTS,
    campaigns: INITIAL_CAMPAIGNS,
    adSets: INITIAL_AD_SETS,
    ads: INITIAL_ADS,
    mediaAssets: INITIAL_MEDIA_ASSETS,
    recommendations: INITIAL_RECOMMENDATIONS,
    automationRules: INITIAL_AUTOMATION_RULES,
    pendingApprovals: INITIAL_PENDING_APPROVALS,
    executionLogs: INITIAL_EXECUTION_LOGS,
    leads: INITIAL_LEADS,
    followUps: INITIAL_FOLLOW_UPS,
    aiThreads: INITIAL_AI_THREADS,
    teamMembers: INITIAL_TEAM,
    permissionMatrix: INITIAL_PERMISSION_MATRIX,
    notifications: INITIAL_NOTIFICATIONS,
    securityLogs: INITIAL_SECURITY_LOGS,
    reports: INITIAL_REPORTS,
    scheduledReports: INITIAL_SCHEDULED_REPORTS,
    integrationSettings: {
      autoSyncInsights: true,
      syncIntervalMinutes: 1,
      instantLeadWebhook: true,
      webhookUrl: "",
      metaAppId: getEnvMetaAppId(),
    },
    workspacePreferences: {
      currency: "INR (₹) — Indian Rupee",
      timezone: "Asia/Kolkata (IST +05:30)",
      defaultSafetyMode: "Recommend (Approval Required)",
    },
    notificationPrefs: [
      { id: "new-leads", label: "New Meta Leads Received", email: true, inApp: true },
      { id: "cpl-threshold", label: "CPL Exceeds Threshold Alert", email: true, inApp: true },
      { id: "pending-approval", label: "Pending Automation Approval", email: true, inApp: true },
      { id: "oauth-expiry", label: "Meta OAuth Token Expiry Warning", email: true, inApp: true },
    ],
    subscriptionPlan: "agency",
    appliedDiagnosticIds: [],
  };
}

const SERVER_SNAPSHOT: PersistedState = getInitialPersistedState();
let clientState: PersistedState = SERVER_SNAPSHOT;
let storageLoaded = false;
const stateListeners = new Set<() => void>();

function subscribeState(listener: () => void) {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

function getStorageKey(uid?: string | null) {
  return uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY;
}

function mergeById<T extends { id: string }>(incoming: T[], existing: T[]): T[] {
  if (incoming.length === 0) return existing;
  const incomingIds = new Set(incoming.map((item) => item.id));
  return [...incoming, ...existing.filter((item) => !incomingIds.has(item.id))];
}

function reconcileAccountEntities(params: {
  accountId: string;
  synced: FullMetaSyncResult;
  prevCampaigns: Campaign[];
  prevAdSets: AdSet[];
  prevAds: AdCreative[];
}) {
  const { accountId, synced, prevCampaigns, prevAdSets, prevAds } = params;
  const cleanAccountId = accountId.startsWith("act_") ? accountId : `act_${accountId}`;
  const matchesAccount = (adAccId: string) =>
    adAccId === accountId || adAccId === cleanAccountId;

  const incomingCampaignIds = new Set(synced.campaigns.map((c) => c.id));
  const replacedAccountCampaignIds = new Set(
    prevCampaigns
      .filter((c) => matchesAccount(c.adAccountId) && c.status !== "Draft")
      .map((c) => c.id)
  );

  const campaigns: Campaign[] = [
    ...synced.campaigns,
    ...prevCampaigns.filter(
      (c) =>
        !incomingCampaignIds.has(c.id) &&
        !(matchesAccount(c.adAccountId) && c.status !== "Draft")
    ),
  ];

  const validCampaignIds = new Set(campaigns.map((c) => c.id));

  const adSets: AdSet[] =
    synced.adSetsSynced !== false
      ? [
          ...synced.adSets,
          ...prevAdSets.filter(
            (a) =>
              !synced.adSets.some((inc) => inc.id === a.id) &&
              !replacedAccountCampaignIds.has(a.campaignId) &&
              validCampaignIds.has(a.campaignId)
          ),
        ]
      : mergeById(synced.adSets, prevAdSets);

  const ads: AdCreative[] =
    synced.adsSynced !== false
      ? [
          ...synced.ads,
          ...prevAds.filter(
            (a) =>
              !synced.ads.some((inc) => inc.id === a.id) &&
              !replacedAccountCampaignIds.has(a.campaignId) &&
              validCampaignIds.has(a.campaignId)
          ),
        ]
      : mergeById(synced.ads, prevAds);

  return { campaigns, adSets, ads };
}

const LOW_FUND_THRESHOLD = 50;

function formatFundValue(amount: number, currency: string): string {
  const code = currency.split(/\s+/)[0]?.toUpperCase() || "INR";
  return code === "INR"
    ? `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${code} ${amount.toFixed(2)}`;
}

function reconcileLowFundNotifications(
  accounts: MetaAdAccount[],
  existingNotifications: AppNotification[]
): { notifications: AppNotification[]; newlyAlerted: MetaAdAccount[] } {
  const newlyAlerted: MetaAdAccount[] = [];
  const recoveredPrefixes = new Set(
    accounts
      .filter((a) => !a.hidden && typeof a.adsFund === "number" && a.adsFund >= LOW_FUND_THRESHOLD)
      .map((a) => `notif-lowfund-${a.id}-`)
  );

  let nextNotifications = existingNotifications.map((n) => {
    for (const prefix of recoveredPrefixes) {
      if (!n.read && n.id.startsWith(prefix)) {
        return { ...n, read: true };
      }
    }
    return n;
  });

  const additions: AppNotification[] = [];
  for (const acc of accounts) {
    if (acc.hidden) continue;
    if (typeof acc.adsFund !== "number" || acc.adsFund >= LOW_FUND_THRESHOLD) continue;
    const prefix = `notif-lowfund-${acc.id}-`;
    const alreadyUnread = nextNotifications.some((n) => !n.read && n.id.startsWith(prefix));
    if (alreadyUnread) continue;

    const fundLabel = formatFundValue(acc.adsFund, acc.currency);
    const thresholdLabel = acc.currency.toUpperCase().startsWith("INR") ? "₹50" : "50";
    additions.push({
      id: `${prefix}${Date.now()}`,
      title: `Low Fund Alert (${fundLabel}): ${acc.clientName} (Client ID: ${acc.clientId}) · ${acc.id}`,
      description: `Remaining Ads Fund is below ${thresholdLabel} (${fundLabel}) for ${acc.clientName} (ID: ${acc.clientId}) on ${acc.id}. Add funds to avoid delivery pause.`,
      category: "Budget Alert",
      client: `${acc.clientName} (${acc.clientId})`,
      timeAgo: "Just now",
      read: false,
      statusLabel: "Action Needed",
      href: `/ad-accounts/detail?id=${acc.id}`,
    });
    newlyAlerted.push(acc);
  }

  if (additions.length > 0) {
    nextNotifications = [...additions, ...nextNotifications];
  }
  return { notifications: nextNotifications, newlyAlerted };
}

function getClientSnapshot(): PersistedState {
  if (!storageLoaded && typeof window !== "undefined") {
    storageLoaded = true;
    if (!isFirebaseConfigured()) {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<PersistedState>;
          const hydrated = { ...SERVER_SNAPSHOT, ...parsed };
          const { notifications } = reconcileLowFundNotifications(
            hydrated.adAccounts,
            hydrated.notifications
          );
          clientState = { ...hydrated, notifications };
        }
      } catch {
        // Ignore storage read errors
      }
    }
  }
  return clientState;
}

function getServerSnapshot(): PersistedState {
  return SERVER_SNAPSHOT;
}

let clientTheme: "light" | "dark" = "light";
let themeLoaded = false;
const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

function getThemeSnapshot(): "light" | "dark" {
  if (!themeLoaded && typeof window !== "undefined") {
    themeLoaded = true;
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") {
        clientTheme = saved;
      }
    } catch {
      // Ignore
    }
  }
  return clientTheme;
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

interface AdPilotContextValue extends PersistedState {
  selectedAgency: string;
  setSelectedAgency: (agency: string) => void;
  updateWorkspacePreferences: (patch: Partial<WorkspacePreferences>) => void;
  updateNotificationPrefs: (prefs: NotificationPreferenceItem[]) => void;
  setSubscriptionPlan: (plan: SubscriptionPlanId) => void;
  selectedClientId: string;
  setSelectedClientId: (clientId: string) => void;
  selectedAccountId: string;
  setSelectedAccountId: (accountId: string) => void;
  dateRange: string;
  setDateRange: (range: string) => void;
  dateRangeSelection: DateRangeSelection;
  setDateRangeSelection: (selection: DateRangeSelection) => void;
  syncingInsights: boolean;
  comparePrevPeriod: boolean;
  setComparePrevPeriod: (v: boolean) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  toasts: ToastItem[];
  showToast: (title: string, description?: string, variant?: ToastItem["variant"]) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
  organizationQuota: OrganizationQuotaInfo | null;
  tenantInvoices: PlatformInvoiceRecord[];

  // Filtered views based on topbar client/account selectors
  filteredAccounts: MetaAdAccount[];
  filteredCampaigns: Campaign[];
  filteredAdSets: AdSet[];
  filteredAds: AdCreative[];
  filteredMediaAssets: MediaAsset[];
  filteredLeads: Lead[];
  dailyTrendPoints: DailyMetricPoint[];
  prevPeriodSummary: PeriodSummaryMetrics | null;
  unreadNotificationsCount: number;
  pendingApprovalsCount: number;

  // Mutations
  addClient: (client: Omit<Client, "id" | "activeSince" | "adAccountsCount" | "totalSpend" | "totalLeads" | "blendedCpl" | "roas" | "status">) => Client | null;
  updateClient: (
    clientId: string,
    patch: Partial<
      Pick<
        Client,
        | "name"
        | "legalName"
        | "contactPerson"
        | "email"
        | "phone"
        | "website"
        | "industry"
        | "assignedTeam"
      >
    >
  ) => void;
  updateClientNotes: (clientId: string, notes: string) => void;
  toggleClientHidden: (clientId: string) => void;
  deleteClient: (clientId: string) => void;
  syncAdAccount: (
    accountId: string,
    options?: { silent?: boolean; dateRange?: DateRangeSelection }
  ) => void;
  syncAllAccounts: (options?: { silent?: boolean }) => void;
  reconnectAdAccount: (accountId: string) => void;
  disconnectAdAccount: (accountId: string) => void;
  toggleAdAccountHidden: (accountId: string) => void;
  deleteAdAccount: (accountId: string) => void;
  connectMetaAccount: (payload: {
    businessPortfolio: string;
    facebookPage: string;
    instagramHandle: string;
    adAccountLabel: string;
    clientId?: string;
  }) => void;
  importMetaAdAccount: (payload: {
    account: DiscoveredMetaAccount;
    pages: DiscoveredMetaPage[];
    clientId?: string;
    accessToken?: string;
    tokenInfo?: MetaTokenInfo | null;
    rememberToken?: boolean;
  }) => Promise<void>;
  saveMetaConnection: (payload: {
    accessToken: string;
    pages: DiscoveredMetaPage[];
    tokenInfo?: MetaTokenInfo | null;
    rememberToken?: boolean;
  }) => void;
  clearMetaConnection: () => void;
  updateIntegrationSettings: (patch: Partial<IntegrationSettings>) => void;
  addCampaign: (campaign: Omit<Campaign, "id" | "spent" | "results" | "cpl" | "roas" | "frequency" | "cpm" | "cpc" | "ctr" | "impressions" | "reach" | "clicks">) => Campaign;
  updateCampaign: (id: string, patch: Partial<Campaign>) => void;
  toggleCampaignStatus: (id: string) => void;
  duplicateCampaign: (id: string) => Campaign | null;
  deleteCampaign: (id: string, options?: { silent?: boolean }) => Promise<boolean>;
  addAdSet: (adSet: Omit<AdSet, "id" | "spent" | "reach" | "impressions" | "clicks" | "results" | "resultsLabel" | "cpl" | "ctr">) => AdSet;
  updateAdSet: (id: string, patch: Partial<AdSet>) => void;
  toggleAdSetStatus: (id: string) => void;
  addAd: (ad: Omit<AdCreative, "id" | "impressions" | "clicks" | "ctr" | "spent" | "leads" | "thumbstopRate">) => AdCreative;
  updateAd: (id: string, patch: Partial<AdCreative>) => void;
  toggleAdStatus: (id: string) => void;
  addMediaAsset: (asset: Omit<MediaAsset, "id" | "uploadedAt">) => MediaAsset;
  deleteMediaAsset: (id: string) => void;
  applyRecommendation: (id: string) => void;
  dismissRecommendation: (id: string) => void;
  refreshRecommendations: () => void;
  applyBudgetAllocation: (monthlyBudget: number, priority: string) => void;
  toggleRuleStatus: (id: string) => void;
  runAutomationEvaluation: () => { matched: number; approvalsQueued: number; autoExecuted: number };
  addAutomationRule: (rule: Omit<AutomationRule, "id" | "executions" | "status" | "nodes">) => AutomationRule;
  updateRuleNodes: (id: string, nodes: WorkflowNode[], enable?: boolean) => void;
  approvePendingAction: (id: string) => void;
  rejectPendingAction: (id: string) => void;
  addLead: (lead: {
    name: string;
    phone: string;
    email: string;
    clientId: string;
    campaignName?: string;
  }) => Lead;
  moveLeadStage: (leadId: string, stage: LeadStage) => void;
  assignLead: (leadId: string, assignee: string) => void;
  addLeadNote: (leadId: string, text: string) => void;
  completeFollowUp: (followUpId: string) => void;
  rescheduleFollowUp: (followUpId: string, newDate: string) => void;
  addAiThread: (title?: string) => AIChatThread;
  deleteAiThread: (threadId: string) => void;
  deleteAiMessage: (threadId: string, messageId: string) => void;
  sendAiMessage: (threadId: string | undefined, prompt: string) => Promise<string>;
  generateAiCampaignBlueprint: (
    brief: AiCampaignBrief,
    mediaFrames?: Array<{ mimeType: string; data: string }>,
    extraNotes?: string
  ) => Promise<AiCampaignBlueprint>;
  getActiveMetaCredentials: () => { accessToken: string | null; pages: DiscoveredMetaPage[] };
  aiResponding: boolean;
  applyAiThreadRecommendation: (threadId: string, messageId: string) => void;
  applyDiagnosticFix: (
    campaignId: string,
    campaignName: string,
    fix?: { actionType?: "pause" | "reduce_budget" | "scale_budget" | "inspect"; suggestedDailyBudget?: number }
  ) => void;
  inviteTeamMember: (member: { name: string; email: string; role: TeamMember["role"]; assignedClients: string[] }) => TeamMember | null;
  updateTeamMemberRole: (id: string, role: TeamMember["role"], assignedClients?: string[]) => void;
  removeTeamMember: (id: string) => void;
  savePermissionMatrix: (rows: PermissionMatrixRow[]) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addGeneratedReport: (input: Omit<GeneratedReport, "id" | "generatedAt">) => GeneratedReport;
  addScheduledReport: (input: Omit<ScheduledReport, "id" | "status">) => ScheduledReport;
  toggleScheduledReportStatus: (id: string) => void;
  sendReportEmail: (reportTitle: string, recipientEmail: string) => Promise<void> | void;
}

const AdPilotContext = createContext<AdPilotContextValue | null>(null);

export function AdPilotProvider({ children }: { children: React.ReactNode }) {
  const { user, firebaseConfigured } = useAuth();
  const state = useSyncExternalStore(subscribeState, getClientSnapshot, getServerSnapshot);
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const selectedAgency = state.selectedAgency ?? "AdPilot Workspace";
  const firestoreHydratedUidRef = useRef<string | null>(null);
  const currentUidRef = useRef<string | null>(user?.uid ?? null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [organizationQuota, setOrganizationQuota] = useState<OrganizationQuotaInfo | null>(null);
  const [tenantInvoices, setTenantInvoices] = useState<PlatformInvoiceRecord[]>([]);

  useEffect(() => {
    currentUidRef.current = user?.uid ?? null;
  }, [user?.uid]);

  const persistToFirestore = useCallback(
    (uid: string, nextState: PersistedState, options?: { immediate?: boolean }) => {
      const services = getFirebaseServices();
      if (!services) return;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const flush = () => {
        const cleanState = JSON.parse(JSON.stringify(nextState)) as PersistedState;
        void setDoc(
          doc(services.db, "workspaces", uid),
          {
            ownerUid: uid,
            selectedAgency: cleanState.selectedAgency ?? "AdPilot Workspace",
            state: cleanState,
            updatedAt: serverTimestamp(),
          },
          { mergeFields: ["ownerUid", "selectedAgency", "state", "updatedAt"] }
        ).catch(() => {
          // Firestore offline/permission fallback remains cached in user-scoped localStorage
        });
      };
      if (options?.immediate) {
        flush();
      } else {
        saveTimerRef.current = setTimeout(flush, 250);
      }
    },
    []
  );

  const getAuditActor = () =>
    user?.email || user?.displayName || selectedAgency || "Workspace Owner";
  const getAuditTimestamp = () =>
    new Date().toLocaleString("en-IN", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  const getAuditIp = () => (user?.uid ? `uid:${user.uid.slice(0, 8)}` : "local");

  const setSelectedAgency = (agency: string) => {
    setState((prev) => ({
      ...prev,
      selectedAgency: agency,
    }));
  };

  const updateWorkspacePreferences = (patch: Partial<WorkspacePreferences>) => {
    setState((prev) => ({
      ...prev,
      workspacePreferences: {
        ...(prev.workspacePreferences ?? {}),
        currency: prev.workspacePreferences?.currency ?? "INR (₹) — Indian Rupee",
        timezone: prev.workspacePreferences?.timezone ?? "Asia/Kolkata (IST +05:30)",
        defaultSafetyMode:
          prev.workspacePreferences?.defaultSafetyMode ?? "Recommend (Approval Required)",
        ...patch,
      },
    }));
  };

  const updateNotificationPrefs = (prefs: NotificationPreferenceItem[]) => {
    setState((prev) => ({
      ...prev,
      notificationPrefs: prefs,
    }));
  };

  const setSubscriptionPlan = (plan: SubscriptionPlanId) => {
    setState((prev) => ({
      ...prev,
      subscriptionPlan: plan,
    }));
    const defaults = getDefaultPlanQuotas(plan);
    setOrganizationQuota((prev) =>
      prev
        ? {
            ...prev,
            planId: plan,
            plan: defaults.plan,
            seatLimit: defaults.seatLimit,
            metaAccountLimit: defaults.metaAccountLimit,
            clientLimit: defaults.clientLimit,
          }
        : prev
    );
    if (firebaseConfigured && user) {
      void (async () => {
        try {
          const idToken = await user.getIdToken();
          const endpoint =
            process.env.NEXT_PUBLIC_TENANT_BILLING_URL?.trim() || "/api/tenant-billing";
          await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ planId: plan }),
          });
        } catch {
          // Non-blocking fallback
        }
      })();
    }
  };

  const [clientSelection, setClientSelection] = useState<{ uid: string | null; id: string } | null>(
    null
  );
  const [accountSelection, setAccountSelection] = useState<{ uid: string | null; id: string } | null>(
    null
  );
  const currentScopeUid = user?.uid ?? null;
  const filterStorageKey = `adpilot_topbar_filters_${currentScopeUid ?? "anon"}`;

  const readSessionFilter = (field: "clientId" | "accountId"): string => {
    if (typeof window === "undefined" || !currentScopeUid) return "all";
    try {
      const raw = window.sessionStorage.getItem(filterStorageKey);
      if (!raw) return "all";
      const parsed = JSON.parse(raw) as { clientId?: string; accountId?: string };
      return parsed[field] || "all";
    } catch {
      return "all";
    }
  };

  const selectedClientId =
    clientSelection && clientSelection.uid === currentScopeUid
      ? clientSelection.id
      : readSessionFilter("clientId");
  const selectedAccountId =
    accountSelection && accountSelection.uid === currentScopeUid
      ? accountSelection.id
      : readSessionFilter("accountId");
  const setSelectedClientId = (id: string) => {
    setClientSelection({ uid: currentScopeUid, id });
    if (typeof window !== "undefined") {
      try {
        const prev = JSON.parse(window.sessionStorage.getItem(filterStorageKey) || "{}") as Record<
          string,
          unknown
        >;
        window.sessionStorage.setItem(
          filterStorageKey,
          JSON.stringify({ ...prev, clientId: id })
        );
      } catch {
        // Ignore storage errors
      }
    }
  };
  const setSelectedAccountId = (id: string) => {
    setAccountSelection({ uid: currentScopeUid, id });
    if (typeof window !== "undefined") {
      try {
        const prev = JSON.parse(window.sessionStorage.getItem(filterStorageKey) || "{}") as Record<
          string,
          unknown
        >;
        window.sessionStorage.setItem(
          filterStorageKey,
          JSON.stringify({ ...prev, accountId: id })
        );
      } catch {
        // Ignore storage errors
      }
    }
  };

  useEffect(() => {
    let cancelled = false;

    if (!firebaseConfigured) {
      return;
    }

    if (!user) {
      firestoreHydratedUidRef.current = null;
      clientState = getInitialPersistedState();
      stateListeners.forEach((l) => l());
      return;
    }

    // Hydrate user-scoped local cache immediately, then sync authoritative state from Cloud Firestore
    const uidKey = getStorageKey(user.uid);
    try {
      const cached = window.localStorage.getItem(uidKey);
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<PersistedState>;
        const hydrated = { ...getInitialPersistedState(), ...parsed };
        const { notifications: checkedNotifications } = reconcileLowFundNotifications(
          hydrated.adAccounts,
          hydrated.notifications
        );
        clientState = { ...hydrated, notifications: checkedNotifications };
        if (clientState.integrationSettings?.metaAccessToken) {
          saveMetaSessionToken(clientState.integrationSettings.metaAccessToken, user.uid);
        }
        if (clientState.integrationSettings?.metaPages?.length) {
          saveMetaSessionPages(clientState.integrationSettings.metaPages, user.uid);
        }
      } else {
        clientState = getInitialPersistedState();
      }
    } catch {
      clientState = getInitialPersistedState();
    }
    stateListeners.forEach((l) => l());

    const services = getFirebaseServices();
    if (!services) return;

    let unsubOrg: (() => void) | null = null;
    let unsubOrgEmail: (() => void) | null = null;

    const applyOrgSnapshotData = (orgData: Partial<OrganizationQuotaInfo>) => {
      const nextPlanId: SubscriptionPlanId =
        orgData.planId === "free" || orgData.planId === "pro" || orgData.planId === "agency"
          ? orgData.planId
          : "agency";
      const defaults = getDefaultPlanQuotas(nextPlanId);
      setOrganizationQuota({
        status: orgData.status ?? "Active",
        seatLimit: typeof orgData.seatLimit === "number" ? orgData.seatLimit : defaults.seatLimit,
        metaAccountLimit:
          typeof orgData.metaAccountLimit === "number"
            ? orgData.metaAccountLimit
            : defaults.metaAccountLimit,
        clientLimit:
          typeof orgData.clientLimit === "number" ? orgData.clientLimit : defaults.clientLimit,
        plan: orgData.plan ?? defaults.plan,
        planId: nextPlanId,
        name: orgData.name,
      });
      if (clientState.subscriptionPlan !== nextPlanId) {
        clientState = { ...clientState, subscriptionPlan: nextPlanId };
        stateListeners.forEach((l) => l());
      }
    };

    void (async () => {
      try {
        const workspaceRef = doc(services.db, "workspaces", user.uid);
        const snap = await getDoc(workspaceRef);
        if (cancelled) return;

        if (snap.exists()) {
          const data = snap.data() as {
            state?: Partial<PersistedState>;
            selectedAgency?: string;
          };
          if (data.state) {
            const initial = getInitialPersistedState();
            const rawMerged: PersistedState = {
              ...initial,
              ...data.state,
              integrationSettings: {
                ...initial.integrationSettings,
                ...(data.state.integrationSettings ?? {}),
              },
              workspacePreferences: {
                ...initial.workspacePreferences!,
                ...(data.state.workspacePreferences ?? {}),
              },
              selectedAgency: data.state.selectedAgency ?? data.selectedAgency ?? "AdPilot Workspace",
            };
            const { notifications: checkedNotifications } = reconcileLowFundNotifications(
              rawMerged.adAccounts,
              rawMerged.notifications
            );
            const merged: PersistedState = {
              ...rawMerged,
              notifications: checkedNotifications,
            };
            clientState = merged;
            if (merged.integrationSettings?.metaAccessToken) {
              saveMetaSessionToken(merged.integrationSettings.metaAccessToken, user.uid);
            }
            if (merged.integrationSettings?.metaPages?.length) {
              saveMetaSessionPages(merged.integrationSettings.metaPages, user.uid);
            }
            try {
              window.localStorage.setItem(uidKey, JSON.stringify(merged));
            } catch {
              // Ignore storage quota errors
            }
            stateListeners.forEach((l) => l());
          }
        } else {
          const initial = getClientSnapshot();
          const cleanState = JSON.parse(JSON.stringify(initial)) as PersistedState;
          await setDoc(
            workspaceRef,
            {
              ownerUid: user.uid,
              ownerEmail: user.email ?? "",
              selectedAgency: cleanState.selectedAgency ?? "AdPilot Workspace",
              state: cleanState,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
        firestoreHydratedUidRef.current = user.uid;

        // Subscribe in real time to organization quotas, suspension status, and invoices
        try {
          unsubOrg = onSnapshot(
            doc(services.db, "organizations", user.uid),
            (orgSnap) => {
              if (cancelled) return;
              if (orgSnap.exists()) {
                applyOrgSnapshotData(orgSnap.data() as Partial<OrganizationQuotaInfo>);
                if (unsubOrgEmail) {
                  unsubOrgEmail();
                  unsubOrgEmail = null;
                }
              } else if (user.email && !unsubOrgEmail) {
                unsubOrgEmail = onSnapshot(
                  query(
                    collection(services.db, "organizations"),
                    where("ownerEmail", "==", user.email.toLowerCase())
                  ),
                  (emailSnap) => {
                    if (cancelled || emailSnap.empty) return;
                    applyOrgSnapshotData(
                      emailSnap.docs[0].data() as Partial<OrganizationQuotaInfo>
                    );
                  },
                  () => undefined
                );
              }
            },
            () => undefined
          );

          const invSnap = await getDocs(
            query(
              collection(services.db, "platformInvoices"),
              where("ownerUid", "==", user.uid)
            )
          ).catch(() => null);
          if (!cancelled && invSnap) {
            const invList = invSnap.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<PlatformInvoiceRecord, "id">),
              }))
              .sort((a, b) => (b.billingDate || "").localeCompare(a.billingDate || ""));
            setTenantInvoices(invList);
          }
        } catch {
          // Non-blocking: tenant continues with workspace defaults
        }
      } catch {
        // Keep local cache active if Firestore is temporarily unreachable
        firestoreHydratedUidRef.current = user.uid;
      }
    })();

    return () => {
      cancelled = true;
      if (unsubOrg) unsubOrg();
      if (unsubOrgEmail) unsubOrgEmail();
    };
  }, [user, firebaseConfigured]);

  const effectiveQuota = useMemo<OrganizationQuotaInfo | null>(() => {
    if (organizationQuota) return organizationQuota;
    if (!firebaseConfigured || !user) return null;
    const planId = state.subscriptionPlan ?? "agency";
    const defaults = getDefaultPlanQuotas(planId);
    return {
      status: "Active",
      seatLimit: defaults.seatLimit,
      metaAccountLimit: defaults.metaAccountLimit,
      clientLimit: defaults.clientLimit,
      plan: defaults.plan,
      planId,
      name: state.selectedAgency,
    };
  }, [organizationQuota, firebaseConfigured, user, state.subscriptionPlan, state.selectedAgency]);

  const setState = (
    updater: (prev: PersistedState) => PersistedState,
    options?: { immediate?: boolean }
  ) => {
    const next = updater(getClientSnapshot());
    clientState = next;
    try {
      window.localStorage.setItem(getStorageKey(user?.uid), JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    stateListeners.forEach((l) => l());
    if (user && firestoreHydratedUidRef.current === user.uid) {
      persistToFirestore(user.uid, next, options);
    }
  };

  const [dateRangeSelection, setDateRangeSelectionState] = useState<DateRangeSelection>({
    preset: "last_30d",
  });
  const dateRange = useMemo(
    () => resolveDateWindow(dateRangeSelection).label,
    [dateRangeSelection]
  );
  const setDateRange = (label: string) => {
    const lower = label.toLowerCase();
    const preset: DateRangeSelection["preset"] = lower.includes("today")
      ? "today"
      : lower.includes("yesterday")
        ? "yesterday"
        : lower.includes("7")
          ? "last_7d"
          : lower.includes("14")
            ? "last_14d"
            : lower.includes("90")
              ? "last_90d"
              : lower.includes("this month")
                ? "this_month"
                : lower.includes("last month")
                  ? "last_month"
                  : lower.includes("this year")
                    ? "this_year"
                    : lower.includes("last year")
                      ? "last_year"
                      : lower.includes("custom")
                        ? "custom"
                        : "last_30d";
    setDateRangeSelection({ preset });
  };
  const [activeSyncCount, setActiveSyncCount] = useState(0);
  const syncingInsights = activeSyncCount > 0;
  const [aiResponding, setAiResponding] = useState(false);
  const [comparePrevPeriod, setComparePrevPeriod] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Sync theme class to <html> element
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const showToast = (title: string, description?: string, variant: ToastItem["variant"] = "success") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, description, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleTheme = () => {
    const next: "light" | "dark" = theme === "light" ? "dark" : "light";
    clientTheme = next;
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore
    }
    themeListeners.forEach((l) => l());
  };

  const resetDemoData = () => {
    const fresh = getInitialPersistedState();
    clientState = fresh;
    clearMetaSessionToken(user?.uid);
    try {
      window.localStorage.removeItem(getStorageKey(user?.uid));
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (user && firestoreHydratedUidRef.current === user.uid) {
      persistToFirestore(user.uid, fresh);
    }
    stateListeners.forEach((l) => l());
    setSelectedClientId("all");
    setSelectedAccountId("all");
    showToast("Workspace reset", "All local workspace records were cleared.");
  };

  const hiddenClientIds = useMemo(
    () => new Set(state.clients.filter((c) => c.hidden).map((c) => c.id)),
    [state.clients]
  );

  const hiddenAccountIds = useMemo(
    () => new Set(state.adAccounts.filter((a) => a.hidden).map((a) => a.id)),
    [state.adAccounts]
  );

  const filteredAccounts = useMemo(() => {
    return state.adAccounts.filter((acc) => {
      if (selectedClientId === "all" && hiddenClientIds.has(acc.clientId)) return false;
      if (selectedClientId !== "all" && acc.clientId !== selectedClientId) return false;
      if (selectedAccountId === "all" && hiddenAccountIds.has(acc.id)) return false;
      if (selectedAccountId !== "all" && acc.id !== selectedAccountId) return false;
      return true;
    });
  }, [state.adAccounts, hiddenClientIds, hiddenAccountIds, selectedClientId, selectedAccountId]);

  const filteredCampaigns = useMemo(() => {
    return state.campaigns.filter((c) => {
      if (selectedClientId === "all" && hiddenClientIds.has(c.clientId)) return false;
      if (selectedClientId !== "all" && c.clientId !== selectedClientId) return false;
      if (selectedAccountId === "all" && hiddenAccountIds.has(c.adAccountId)) return false;
      if (selectedAccountId !== "all" && c.adAccountId !== selectedAccountId) return false;
      return true;
    });
  }, [state.campaigns, hiddenClientIds, hiddenAccountIds, selectedClientId, selectedAccountId]);

  const filteredAdSets = useMemo(() => {
    const allowedCampaignIds = new Set(filteredCampaigns.map((c) => c.id));
    return state.adSets.filter((a) => {
      if (selectedClientId === "all" && hiddenClientIds.has(a.clientId)) return false;
      if (selectedClientId !== "all" && a.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && !allowedCampaignIds.has(a.campaignId)) return false;
      return true;
    });
  }, [state.adSets, filteredCampaigns, hiddenClientIds, selectedClientId, selectedAccountId]);

  const filteredAds = useMemo(() => {
    const allowedCampaignIds = new Set(filteredCampaigns.map((c) => c.id));
    return state.ads.filter((ad) => {
      if (selectedClientId === "all" && hiddenClientIds.has(ad.clientId)) return false;
      if (selectedClientId !== "all" && ad.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && !allowedCampaignIds.has(ad.campaignId)) return false;
      return true;
    });
  }, [state.ads, filteredCampaigns, hiddenClientIds, selectedClientId, selectedAccountId]);

  const filteredMediaAssets = useMemo(() => {
    return state.mediaAssets.filter((asset) => {
      if (selectedClientId === "all" && hiddenClientIds.has(asset.clientId)) return false;
      if (selectedClientId !== "all" && asset.clientId !== selectedClientId) return false;
      return true;
    });
  }, [state.mediaAssets, hiddenClientIds, selectedClientId]);

  const filteredLeads = useMemo(() => {
    return state.leads.filter((lead) => {
      if (selectedClientId === "all" && hiddenClientIds.has(lead.clientId)) return false;
      if (selectedClientId !== "all" && lead.clientId !== selectedClientId) return false;
      return true;
    });
  }, [state.leads, hiddenClientIds, selectedClientId]);

  const dailyTrendPoints = useMemo<DailyMetricPoint[]>(() => {
    const map = state.dailyTrendsByAccount ?? {};
    const byKey = new Map<
      string,
      {
        isoDate: string;
        date: string;
        spend: number;
        leads: number;
        reach: number;
        impressions: number;
        weightedRoasSum: number;
      }
    >();

    for (const acc of filteredAccounts) {
      const pts = map[acc.id];
      if (!pts?.length) continue;
      for (const pt of pts) {
        const key = pt.isoDate || pt.date;
        const existing = byKey.get(key);
        if (!existing) {
          byKey.set(key, {
            isoDate: pt.isoDate || "",
            date: pt.date,
            spend: pt.spend,
            leads: pt.leads,
            reach: pt.reach,
            impressions: pt.impressions,
            weightedRoasSum: pt.roas * pt.spend,
          });
        } else {
          existing.spend = roundCurrency(existing.spend + pt.spend);
          existing.leads += pt.leads;
          existing.reach += pt.reach;
          existing.impressions += pt.impressions;
          existing.weightedRoasSum += pt.roas * pt.spend;
        }
      }
    }

    return [...byKey.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, row]) => ({
        isoDate: row.isoDate || undefined,
        date: row.date,
        spend: roundCurrency(row.spend),
        leads: row.leads,
        cpl: calculateCpl(row.spend, row.leads),
        roas:
          row.spend > 0 && row.weightedRoasSum > 0
            ? Math.round((row.weightedRoasSum / row.spend) * 10) / 10
            : 0,
        reach: row.reach,
        impressions: row.impressions,
      }));
  }, [filteredAccounts, state.dailyTrendsByAccount]);

  const prevPeriodSummary = useMemo<PeriodSummaryMetrics | null>(() => {
    const map = state.prevPeriodSummaryByAccount ?? {};
    let hasAny = false;
    let spend = 0;
    let leads = 0;
    let impressions = 0;
    let reach = 0;
    let clicks = 0;
    let weightedRoasSum = 0;

    for (const acc of filteredAccounts) {
      const summary = map[acc.id];
      if (!summary) continue;
      hasAny = true;
      spend = roundCurrency(spend + summary.spend);
      leads += summary.leads;
      impressions += summary.impressions;
      reach += summary.reach;
      clicks += summary.clicks;
      weightedRoasSum += summary.roas * summary.spend;
    }

    if (!hasAny) return null;
    return {
      spend,
      leads,
      cpl: calculateCpl(spend, leads),
      impressions,
      reach,
      clicks,
      roas: spend > 0 && weightedRoasSum > 0 ? Math.round((weightedRoasSum / spend) * 10) / 10 : 0,
    };
  }, [filteredAccounts, state.prevPeriodSummaryByAccount]);

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const pendingApprovalsCount = useMemo(
    () => state.pendingApprovals.filter((a) => a.status === "Pending").length,
    [state.pendingApprovals]
  );

  const addClient: AdPilotContextValue["addClient"] = (input) => {
    const activeClientsCount = state.clients.filter((c) => !c.hidden).length;
    if (effectiveQuota && activeClientsCount >= effectiveQuota.clientLimit) {
      showToast(
        "Client workspace quota reached",
        `Your ${effectiveQuota.plan} plan allows up to ${effectiveQuota.clientLimit} client workspace(s). Upgrade your plan or contact support.`,
        "warning"
      );
      return null;
    }
    const id = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Math.floor(Math.random() * 100);
    const created: Client = {
      ...input,
      id,
      activeSince: new Date().toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      }),
      adAccountsCount: 0,
      totalSpend: 0,
      totalLeads: 0,
      blendedCpl: 0,
      roas: 0,
      status: "Active",
    };
    setState((prev) => ({
      ...prev,
      clients: [created, ...prev.clients],
      notifications: [
        {
          id: `notif-client-${created.id}-${Date.now()}`,
          title: `New Client Added: ${created.name} (ID: ${created.id})`,
          description: `${created.legalName || created.name} · ${created.industry} added to workspace.`,
          category: "Workspace",
          client: `${created.name} (${created.id})`,
          timeAgo: "Just now",
          read: false,
          statusLabel: "Unread",
          href: `/clients/detail?id=${created.id}`,
        },
        ...prev.notifications,
      ],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Created isolated client workspace: ${created.name} (${created.id})`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Client workspace created", `${created.name} is ready for Meta ad account mapping.`);
    return created;
  };

  const updateClient = (
    clientId: string,
    patch: Partial<
      Pick<
        Client,
        | "name"
        | "legalName"
        | "contactPerson"
        | "email"
        | "phone"
        | "website"
        | "industry"
        | "assignedTeam"
      >
    >
  ) => {
    const cleanPatch = {
      ...patch,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.legalName !== undefined ? { legalName: patch.legalName.trim() } : {}),
      ...(patch.contactPerson !== undefined ? { contactPerson: patch.contactPerson.trim() } : {}),
      ...(patch.email !== undefined ? { email: patch.email.trim() } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
      ...(patch.website !== undefined ? { website: patch.website.trim() } : {}),
      ...(patch.industry !== undefined ? { industry: patch.industry.trim() } : {}),
      ...(patch.assignedTeam !== undefined ? { assignedTeam: patch.assignedTeam.trim() } : {}),
    };
    const nextName = cleanPatch.name;
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              ...cleanPatch,
              name: nextName || c.name,
            }
          : c
      ),
      ...(nextName
        ? {
            adAccounts: prev.adAccounts.map((a) =>
              a.clientId === clientId ? { ...a, clientName: nextName } : a
            ),
            campaigns: prev.campaigns.map((c) =>
              c.clientId === clientId ? { ...c, clientName: nextName } : c
            ),
            adSets: prev.adSets.map((s) =>
              s.clientId === clientId ? { ...s, clientName: nextName } : s
            ),
            ads: prev.ads.map((ad) =>
              ad.clientId === clientId ? { ...ad, clientName: nextName } : ad
            ),
            mediaAssets: prev.mediaAssets.map((m) =>
              m.clientId === clientId ? { ...m, clientName: nextName } : m
            ),
            leads: prev.leads.map((l) =>
              l.clientId === clientId ? { ...l, clientName: nextName } : l
            ),
          }
        : {}),
    }));
    showToast("Client details updated", "Contact & account details saved.");
  };

  const updateClientNotes = (clientId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === clientId ? { ...c, notes } : c)),
    }));
    showToast("Workspace notes updated");
  };

  const toggleClientHidden = (clientId: string) => {
    const target = state.clients.find((c) => c.id === clientId);
    if (!target) return;
    const nextHidden = !target.hidden;
    if (nextHidden && selectedClientId === clientId) {
      setSelectedClientId("all");
      setSelectedAccountId("all");
    }
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === clientId ? { ...c, hidden: nextHidden } : c)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `${nextHidden ? "Hid" : "Unhid"} client workspace: ${target.name}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      nextHidden ? "Client hidden" : "Client unhidden",
      nextHidden
        ? `${target.name} is hidden from active views. Use the Hidden filter on Clients to unhide anytime.`
        : `${target.name} is visible in your active workspace again.`
    );
  };

  const deleteClient = (clientId: string) => {
    const target = state.clients.find((c) => c.id === clientId);
    if (!target) return;
    if (selectedClientId === clientId) {
      setSelectedClientId("all");
      setSelectedAccountId("all");
    }
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
      adAccounts: prev.adAccounts.filter((a) => a.clientId !== clientId),
      campaigns: prev.campaigns.filter((c) => c.clientId !== clientId),
      adSets: prev.adSets.filter((a) => a.clientId !== clientId),
      ads: prev.ads.filter((a) => a.clientId !== clientId),
      mediaAssets: prev.mediaAssets.filter((m) => m.clientId !== clientId),
      recommendations: prev.recommendations.filter((r) => r.clientId !== clientId),
      leads: prev.leads.filter((l) => l.clientId !== clientId),
      reports: prev.reports.filter((r) => r.clientId !== clientId),
      scheduledReports: prev.scheduledReports.filter((r) => r.clientId !== clientId),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Deleted client workspace: ${target.name} (${clientId})`,
          ipAddress: getAuditIp(),
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Client deleted", `${target.name} and its workspace records were removed.`, "warning");
  };

  const getActiveMetaToken = () =>
    state.integrationSettings.metaAccessToken?.trim() || getMetaSessionToken(user?.uid);

  const getActiveMetaPages = () =>
    state.integrationSettings.metaPages && state.integrationSettings.metaPages.length > 0
      ? state.integrationSettings.metaPages
      : getMetaSessionPages(user?.uid);

  const syncAdAccount = (
    accountId: string,
    options?: { silent?: boolean; dateRange?: DateRangeSelection }
  ) => {
    const silent = options?.silent === true;
    const activeRange = options?.dateRange ?? dateRangeSelection;
    const existingAccount = state.adAccounts.find((a) => a.id === accountId);
    const sessionToken = getActiveMetaToken();
    const sessionPages = getActiveMetaPages();

    const markAuthExpired = (message: string) => {
      clearMetaSessionToken(user?.uid);
      setState((prev) => ({
        ...prev,
        adAccounts: prev.adAccounts.map((acc) =>
          acc.id === accountId ? { ...acc, permissionStatus: "Auth Expired" } : acc
        ),
        integrationSettings: {
          ...prev.integrationSettings,
          metaAccessToken: undefined,
          metaTokenExpiresAt: undefined,
          metaTokenType: undefined,
        },
      }));
      showToast("Meta token expired", message, "warning");
    };

    if (sessionToken && existingAccount) {
      const expectedUid = user?.uid ?? null;
      setActiveSyncCount((c) => c + 1);
      void (async () => {
        try {
          const synced = await fetchAllMetaAccountData(
            accountId,
            existingAccount.clientId,
            existingAccount.clientName,
            sessionPages,
            sessionToken,
            activeRange
          );
          if (currentUidRef.current !== expectedUid) return;
          const totalSpend = roundCurrency(
            synced.campaigns.reduce((sum, c) => sum + c.spent, 0)
          );
          setState((prev) => {
            const reconciled = reconcileAccountEntities({
              accountId,
              synced,
              prevCampaigns: prev.campaigns,
              prevAdSets: prev.adSets,
              prevAds: prev.ads,
            });
            const clientCampaigns = reconciled.campaigns.filter(
              (c) => c.clientId === existingAccount.clientId
            );
            const clientSpend = roundCurrency(
              clientCampaigns.reduce((sum, c) => sum + c.spent, 0)
            );
            const clientLeads = clientCampaigns.reduce((sum, c) => sum + c.results, 0);
            const clientWeightedRoas =
              clientSpend > 0
                ? Math.round(
                    (clientCampaigns.reduce((sum, c) => sum + c.roas * c.spent, 0) /
                      clientSpend) *
                      10
                  ) / 10
                : 0;
            const nextAccounts = prev.adAccounts.map((acc) =>
              acc.id === accountId
                ? {
                    ...acc,
                    lastSync: "Just now",
                    permissionStatus: "Healthy" as const,
                    spend30d: totalSpend,
                    activeCampaigns: synced.campaigns.filter((c) => c.status === "Active").length,
                    ...(synced.accountFunds
                      ? {
                          adsFund: synced.accountFunds.adsFund,
                          balance: synced.accountFunds.balance,
                          isPrepayAccount: synced.accountFunds.isPrepayAccount,
                          fundingSourceDisplay: synced.accountFunds.fundingSourceDisplay,
                          accountStatusCode: synced.accountFunds.accountStatusCode,
                          monthlySpendCap:
                            synced.accountFunds.monthlySpendCap ?? acc.monthlySpendCap,
                        }
                      : {}),
                  }
                : acc
            );
            const { notifications: nextNotifications } = reconcileLowFundNotifications(
              nextAccounts,
              prev.notifications
            );
            return {
              ...prev,
              adAccounts: nextAccounts,
              notifications: nextNotifications,
              campaigns: reconciled.campaigns,
              adSets: reconciled.adSets,
              ads: reconciled.ads,
              mediaAssets: mergeById(synced.mediaAssets, prev.mediaAssets),
              leads: mergeById(synced.leads, prev.leads),
              dailyTrendsByAccount: {
                ...(prev.dailyTrendsByAccount ?? {}),
                [accountId]: synced.dailyTrend,
              },
              prevPeriodSummaryByAccount: synced.prevPeriodSummary
                ? {
                    ...(prev.prevPeriodSummaryByAccount ?? {}),
                    [accountId]: synced.prevPeriodSummary,
                  }
                : prev.prevPeriodSummaryByAccount,
              clients: prev.clients.map((c) =>
                c.id === existingAccount.clientId
                  ? {
                      ...c,
                      totalSpend: clientSpend,
                      totalLeads: clientLeads,
                      blendedCpl: calculateCpl(clientSpend, clientLeads),
                      roas: clientWeightedRoas || c.roas,
                    }
                  : c
              ),
              securityLogs: [
                {
                  id: `sec-${Date.now()}`,
                  timestamp: "Just now",
                  actor: getAuditActor(),
                  event: `Synced ${synced.campaigns.length} campaigns, ${synced.adSets.length} ad sets, ${synced.ads.length} ads, ${synced.mediaAssets.length} media, ${synced.leads.length} leads for ${accountId}`,
                  ipAddress: getAuditIp(),
                  severity: "Info",
                },
                ...prev.securityLogs,
              ],
            };
          });
          if (
            typeof synced.accountFunds?.adsFund === "number" &&
            synced.accountFunds.adsFund < LOW_FUND_THRESHOLD &&
            (!silent ||
              existingAccount.adsFund === undefined ||
              existingAccount.adsFund >= LOW_FUND_THRESHOLD)
          ) {
            showToast(
              "Low Ads Fund Alert (< 50)",
              `${existingAccount.clientName} (${existingAccount.clientId}) · ${accountId} remaining fund: ${formatFundValue(synced.accountFunds.adsFund, existingAccount.currency)}.`,
              "warning"
            );
          }
          if (!silent) {
            showToast(
              "Full Meta Sync Complete",
              `${synced.campaigns.length} campaigns · ${synced.adSets.length} ad sets · ${synced.ads.length} ads · ${synced.dailyTrend.length} daily points.`
            );
          }
        } catch (err) {
          if (isMetaAuthError(err)) {
            markAuthExpired(
              err instanceof Error
                ? err.message
                : "Meta access token expired. Connect a permanent System User Token under Integrations."
            );
          } else if (!silent) {
            showToast(
              "Meta sync failed",
              err instanceof Error ? err.message : "Temporary error syncing with Meta Graph API.",
              "warning"
            );
          }
        } finally {
          setActiveSyncCount((c) => Math.max(0, c - 1));
        }
      })();
      return;
    }

    if (existingAccount && !INITIAL_AD_ACCOUNTS.some((a) => a.id === accountId)) {
      markAuthExpired(
        "No saved Meta token found. Connect once with a permanent System User Token under Integrations."
      );
      return;
    }

    setState((prev) => ({
      ...prev,
      adAccounts: prev.adAccounts.map((acc) =>
        acc.id === accountId ? { ...acc, lastSync: "Just now" } : acc
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Manual insights sync triggered for ${accountId}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Meta Ad Account synced", `Updated sync timestamp for ${accountId}.`);
  };

  const syncAllAccounts = (options?: { silent?: boolean }) => {
    const token = getActiveMetaToken();
    const realAccounts = state.adAccounts.filter(
      (acc) => !acc.hidden && !INITIAL_AD_ACCOUNTS.some((init) => init.id === acc.id)
    );
    if (realAccounts.length === 0) {
      if (!options?.silent) {
        showToast("No Meta Accounts Connected", "Connect a Meta Ad Account first under Integrations.", "info");
      }
      return;
    }
    if (!token) {
      if (!options?.silent) {
        showToast("Meta reconnect required", "Connect your Meta token under Integrations to sync live data.", "warning");
      }
      return;
    }

    const stampKey = user?.uid
      ? `adpilote_last_autosync_${user.uid}`
      : "adpilote_last_autosync";
    try {
      window.localStorage.setItem(stampKey, String(Date.now()));
    } catch {
      // Ignore storage errors
    }

    for (const acc of realAccounts) {
      syncAdAccount(acc.id, { silent: options?.silent, dateRange: dateRangeSelection });
    }
  };

  const setDateRangeSelection = (next: DateRangeSelection) => {
    setDateRangeSelectionState(next);
    const token = getActiveMetaToken();
    if (!token) return;
    const realAccounts = state.adAccounts.filter(
      (acc) =>
        !acc.hidden &&
        !INITIAL_AD_ACCOUNTS.some((init) => init.id === acc.id) &&
        acc.permissionStatus !== "Auth Expired"
    );
    for (const acc of realAccounts) {
      syncAdAccount(acc.id, { silent: true, dateRange: next });
    }
  };

  const autoSyncRunnerRef = useRef<() => void>(() => {});

  useEffect(() => {
    autoSyncRunnerRef.current = () => {
      if (!state.integrationSettings.autoSyncInsights) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (activeSyncCount > 0) return;

      const token = getActiveMetaToken();
      if (!token) return;

      const realAccounts = state.adAccounts.filter(
        (acc) =>
          !acc.hidden &&
          !INITIAL_AD_ACCOUNTS.some((init) => init.id === acc.id) &&
          acc.permissionStatus !== "Auth Expired"
      );
      if (realAccounts.length === 0) return;

      const intervalMinutes = state.integrationSettings.syncIntervalMinutes ?? 1;
      const intervalMs = Math.max(1, intervalMinutes) * 60 * 1000;
      const stampKey = user?.uid
        ? `adpilote_last_autosync_${user.uid}`
        : "adpilote_last_autosync";
      const now = Date.now();
      try {
        const lastRaw = window.localStorage.getItem(stampKey);
        const lastTs = lastRaw ? Number(lastRaw) : 0;
        if (Number.isFinite(lastTs) && now - lastTs < intervalMs) {
          return;
        }
        window.localStorage.setItem(stampKey, String(now));
      } catch {
        // Ignore storage errors
      }

      for (const acc of realAccounts) {
        syncAdAccount(acc.id, { silent: true, dateRange: dateRangeSelection });
      }
    };
  });

  useEffect(() => {
    if (!state.integrationSettings.autoSyncInsights) return;
    const intervalMinutes = state.integrationSettings.syncIntervalMinutes ?? 1;
    const intervalMs = Math.max(1, intervalMinutes) * 60 * 1000;

    const initialTimer = setTimeout(() => {
      autoSyncRunnerRef.current();
    }, 1500);

    const intervalId = setInterval(() => {
      autoSyncRunnerRef.current();
    }, intervalMs);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        autoSyncRunnerRef.current();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    state.integrationSettings.autoSyncInsights,
    state.integrationSettings.syncIntervalMinutes,
    state.integrationSettings.metaAccessToken,
    state.adAccounts.length,
    user?.uid,
  ]);

  const reconnectAdAccount = (accountId: string) => {
    const activeToken = getActiveMetaToken();
    if (activeToken) {
      syncAdAccount(accountId);
      return;
    }
    if (!INITIAL_AD_ACCOUNTS.some((a) => a.id === accountId)) {
      showToast(
        "Meta reconnect required",
        "Open Integrations → Connect Meta Account to save a permanent System User Token.",
        "warning"
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      adAccounts: prev.adAccounts.map((acc) =>
        acc.id === accountId
          ? { ...acc, permissionStatus: "Healthy", lastSync: "Just now" }
          : acc
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Re-authorized Meta OAuth permissions for ${accountId}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Meta OAuth re-authorized", `Permissions restored for ${accountId}.`);
  };

  const disconnectAdAccount = (accountId: string) => {
    setState((prev) => ({
      ...prev,
      adAccounts: prev.adAccounts.map((acc) =>
        acc.id === accountId ? { ...acc, permissionStatus: "Auth Expired" } : acc
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Disconnected Meta OAuth token for ${accountId}`,
          ipAddress: getAuditIp(),
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Ad Account disconnected", `OAuth token revoked for ${accountId}.`, "warning");
  };

  const toggleAdAccountHidden = (accountId: string) => {
    const target = state.adAccounts.find((a) => a.id === accountId);
    if (!target) return;
    const nextHidden = !target.hidden;
    if (nextHidden && selectedAccountId === accountId) {
      setSelectedAccountId("all");
    }
    setState((prev) => ({
      ...prev,
      adAccounts: prev.adAccounts.map((acc) =>
        acc.id === accountId ? { ...acc, hidden: nextHidden } : acc
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `${nextHidden ? "Hid" : "Unhid"} Meta ad account: ${target.name} (${accountId})`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      nextHidden ? "Ad Account hidden" : "Ad Account unhidden",
      nextHidden
        ? `${target.name} is hidden from active views. Use the Hidden tab on Ad Accounts to unhide anytime.`
        : `${target.name} is visible in your active workspace again.`
    );
  };

  const deleteAdAccount = (accountId: string) => {
    const target = state.adAccounts.find((a) => a.id === accountId);
    if (!target) return;
    if (selectedAccountId === accountId) {
      setSelectedAccountId("all");
    }
    setState((prev) => {
      const removedCampaignIds = new Set(
        prev.campaigns.filter((c) => c.adAccountId === accountId).map((c) => c.id)
      );
      const remainingCampaigns = prev.campaigns.filter((c) => c.adAccountId !== accountId);
      const nextTrends = { ...(prev.dailyTrendsByAccount ?? {}) };
      delete nextTrends[accountId];
      const nextPrevSummary = { ...(prev.prevPeriodSummaryByAccount ?? {}) };
      delete nextPrevSummary[accountId];

      return {
        ...prev,
        adAccounts: prev.adAccounts.filter((a) => a.id !== accountId),
        campaigns: remainingCampaigns,
        adSets: prev.adSets.filter((s) => !removedCampaignIds.has(s.campaignId)),
        ads: prev.ads.filter((ad) => !removedCampaignIds.has(ad.campaignId)),
        recommendations: prev.recommendations.filter(
          (r) => !r.campaignId || !removedCampaignIds.has(r.campaignId)
        ),
        dailyTrendsByAccount: nextTrends,
        prevPeriodSummaryByAccount: nextPrevSummary,
        clients: prev.clients.map((c) =>
          c.id === target.clientId
            ? { ...c, adAccountsCount: Math.max(0, c.adAccountsCount - 1) }
            : c
        ),
        securityLogs: [
          {
            id: `sec-${Date.now()}`,
            timestamp: "Just now",
            actor: getAuditActor(),
            event: `Deleted Meta ad account: ${target.name} (${accountId})`,
            ipAddress: getAuditIp(),
            severity: "Warning",
          },
          ...prev.securityLogs,
        ],
      };
    });
    showToast(
      "Ad Account deleted",
      `${target.name} (${accountId}) and its linked campaigns were removed.`,
      "warning"
    );
  };

  const connectMetaAccount: AdPilotContextValue["connectMetaAccount"] = ({
    businessPortfolio,
    facebookPage,
    instagramHandle,
    adAccountLabel,
    clientId,
  }) => {
    const activeAccountsCount = state.adAccounts.filter((a) => !a.hidden).length;
    if (effectiveQuota && activeAccountsCount >= effectiveQuota.metaAccountLimit) {
      showToast(
        "Meta account quota reached",
        `Your ${effectiveQuota.plan} plan allows up to ${effectiveQuota.metaAccountLimit} Meta ad account(s). Contact your administrator to upgrade.`,
        "warning"
      );
      return;
    }
    const newId = `act_${Math.floor(100000000 + Math.random() * 899999999)}`;
    const matchedClient =
      state.clients.find((c) => c.id === clientId) ?? state.clients[0];
    const resolvedClientId = matchedClient?.id ?? (clientId || "default");
    const resolvedClientName = matchedClient?.name ?? "Default Workspace";
    const newAccount: MetaAdAccount = {
      id: newId,
      name: adAccountLabel.split("(")[0].trim() || "New Meta Account",
      businessPortfolio: businessPortfolio.split("(")[0].trim(),
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      currency: "INR (₹)",
      timezone: "Asia/Kolkata",
      lastSync: "Just now",
      permissionStatus: "Healthy",
      monthlySpendCap: 250000,
      spend30d: 0,
      activeCampaigns: 0,
      assets: [
        {
          id: `ast-${Date.now()}-1`,
          assetType: "Facebook Page",
          assetName: facebookPage,
          identifier: `pg_${Math.floor(100000000 + Math.random() * 899999999)}`,
          rolePermission: "Advertiser + Lead Retrieval",
          status: "Active",
        },
        {
          id: `ast-${Date.now()}-2`,
          assetType: "Instagram Account",
          assetName: instagramHandle,
          identifier: `ig_${Math.floor(100000000 + Math.random() * 899999999)}`,
          rolePermission: "Connected IG Identity",
          status: "Active",
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      adAccounts: [newAccount, ...prev.adAccounts],
      clients: prev.clients.map((c) =>
        c.id === resolvedClientId
          ? { ...c, adAccountsCount: c.adAccountsCount + 1 }
          : c
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Authorized Meta Ad Account ${newAccount.name} (${newId}) for ${resolvedClientName}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      "Meta Connection Confirmed",
      `${newAccount.name} linked to ${resolvedClientName}.`
    );
  };

  const saveMetaConnection: AdPilotContextValue["saveMetaConnection"] = ({
    accessToken,
    pages,
    tokenInfo,
    rememberToken = true,
  }) => {
    const cleanedToken = accessToken.trim();
    if (!cleanedToken) return;
    saveMetaSessionToken(cleanedToken, user?.uid, rememberToken);
    saveMetaSessionPages(pages, user?.uid, rememberToken);

    if (rememberToken) {
      setState((prev) => ({
        ...prev,
        integrationSettings: {
          ...prev.integrationSettings,
          metaAccessToken: cleanedToken,
          metaPages: pages,
          metaTokenConnectedAt: new Date().toISOString(),
          metaTokenExpiresAt: tokenInfo?.expiresAt ?? null,
          metaTokenType: tokenInfo?.type ?? "unknown",
        },
      }));
    }
  };

  const clearMetaConnection = () => {
    clearMetaSessionToken(user?.uid);
    setState((prev) => ({
      ...prev,
      integrationSettings: {
        ...prev.integrationSettings,
        metaAccessToken: undefined,
        metaPages: undefined,
        metaTokenConnectedAt: undefined,
        metaTokenExpiresAt: undefined,
        metaTokenType: undefined,
      },
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: "Cleared saved Meta Access Token from workspace",
          ipAddress: getAuditIp(),
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Saved Meta token cleared", "You can connect a new Meta token anytime.", "warning");
  };

  const importMetaAdAccount: AdPilotContextValue["importMetaAdAccount"] = async ({
    account,
    pages,
    clientId,
    accessToken,
    tokenInfo,
    rememberToken = true,
  }) => {
    const alreadyConnected = state.adAccounts.some((a) => a.id === account.id);
    const activeAccountsCount = state.adAccounts.filter((a) => !a.hidden).length;
    if (
      !alreadyConnected &&
      effectiveQuota &&
      activeAccountsCount >= effectiveQuota.metaAccountLimit
    ) {
      showToast(
        "Meta account quota reached",
        `Your ${effectiveQuota.plan} plan allows up to ${effectiveQuota.metaAccountLimit} Meta ad account(s).`,
        "warning"
      );
      return;
    }
    const expectedUid = user?.uid ?? null;
    if (accessToken) {
      saveMetaSessionToken(accessToken, user?.uid, rememberToken);
      saveMetaSessionPages(pages, user?.uid, rememberToken);
    }

    const matchedClient = state.clients.find((c) => c.id === clientId) ?? state.clients[0];
    const resolvedClientId = matchedClient?.id ?? (clientId || "default");
    const resolvedClientName = matchedClient?.name ?? "Default Workspace";

    let synced: FullMetaSyncResult = {
      campaigns: [],
      adSets: [],
      ads: [],
      mediaAssets: [],
      leads: [],
      dailyTrend: [],
      prevPeriodSummary: null,
      accountFunds: null,
    };

    if (accessToken) {
      try {
        synced = await fetchAllMetaAccountData(
          account.id,
          resolvedClientId,
          resolvedClientName,
          pages,
          accessToken,
          dateRangeSelection
        );
      } catch {
        // Still connect the ad account even if Graph sub-collections are empty/restricted
      }
    }
    if (currentUidRef.current !== expectedUid) return;

    const totalSpend = roundCurrency(
      synced.campaigns.length > 0
        ? synced.campaigns.reduce((sum, c) => sum + c.spent, 0)
        : account.spend30d
    );

    const newAccount: MetaAdAccount = {
      id: account.id,
      name: account.name,
      businessPortfolio: account.businessPortfolio,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      currency: account.currency,
      timezone: account.timezone,
      lastSync: "Just now",
      permissionStatus: "Healthy",
      monthlySpendCap: synced.accountFunds?.monthlySpendCap ?? account.monthlySpendCap,
      spend30d: totalSpend,
      activeCampaigns: synced.campaigns.filter((c) => c.status === "Active").length,
      assets: buildConnectedAssets(pages),
      adsFund: synced.accountFunds?.adsFund ?? account.adsFund,
      balance: synced.accountFunds?.balance ?? account.balance,
      isPrepayAccount: synced.accountFunds?.isPrepayAccount ?? account.isPrepayAccount,
      fundingSourceDisplay:
        synced.accountFunds?.fundingSourceDisplay ?? account.fundingSourceDisplay,
      accountStatusCode: synced.accountFunds?.accountStatusCode ?? account.accountStatusCode,
    };

    setState((prev) => {
      const exists = prev.adAccounts.some((a) => a.id === newAccount.id);
      const nextAccounts = exists
        ? prev.adAccounts.map((a) => (a.id === newAccount.id ? newAccount : a))
        : [newAccount, ...prev.adAccounts];

      const reconciled = reconcileAccountEntities({
        accountId: newAccount.id,
        synced,
        prevCampaigns: prev.campaigns,
        prevAdSets: prev.adSets,
        prevAds: prev.ads,
      });
      const { notifications: nextNotifications } = reconcileLowFundNotifications(
        nextAccounts,
        prev.notifications
      );

      return {
        ...prev,
        adAccounts: nextAccounts,
        notifications: nextNotifications,
        campaigns: reconciled.campaigns,
        adSets: reconciled.adSets,
        ads: reconciled.ads,
        mediaAssets: mergeById(synced.mediaAssets, prev.mediaAssets),
        leads: mergeById(synced.leads, prev.leads),
        dailyTrendsByAccount: {
          ...(prev.dailyTrendsByAccount ?? {}),
          [newAccount.id]: synced.dailyTrend,
        },
        prevPeriodSummaryByAccount: synced.prevPeriodSummary
          ? {
              ...(prev.prevPeriodSummaryByAccount ?? {}),
              [newAccount.id]: synced.prevPeriodSummary,
            }
          : prev.prevPeriodSummaryByAccount,
        integrationSettings:
          accessToken && rememberToken
            ? {
                ...prev.integrationSettings,
                metaAccessToken: accessToken,
                metaPages: pages,
                metaTokenConnectedAt: new Date().toISOString(),
                metaTokenExpiresAt: tokenInfo?.expiresAt ?? prev.integrationSettings.metaTokenExpiresAt ?? null,
                metaTokenType: tokenInfo?.type ?? prev.integrationSettings.metaTokenType ?? "unknown",
              }
            : prev.integrationSettings,
        clients: prev.clients.map((c) => {
          if (c.id !== resolvedClientId) return c;
          const clientCampaigns = reconciled.campaigns.filter((cmp) => cmp.clientId === resolvedClientId);
          const clientSpend = roundCurrency(
            clientCampaigns.reduce((sum, cmp) => sum + cmp.spent, 0)
          );
          const clientLeads = clientCampaigns.reduce((sum, cmp) => sum + cmp.results, 0);
          return {
            ...c,
            adAccountsCount: exists ? c.adAccountsCount : c.adAccountsCount + 1,
            totalSpend: clientCampaigns.length > 0 ? clientSpend : totalSpend > 0 ? totalSpend : c.totalSpend,
            totalLeads: clientCampaigns.length > 0 ? clientLeads : c.totalLeads,
            blendedCpl:
              clientCampaigns.length > 0
                ? calculateCpl(clientSpend, clientLeads)
                : c.blendedCpl,
          };
        }),
        securityLogs: [
          {
            id: `sec-${Date.now()}`,
            timestamp: "Just now",
            actor: getAuditActor(),
            event: `Connected Meta Ad Account ${newAccount.name} (${newAccount.id}): ${synced.campaigns.length} campaigns, ${synced.adSets.length} ad sets, ${synced.ads.length} ads, ${synced.mediaAssets.length} media, ${synced.leads.length} leads`,
            ipAddress: getAuditIp(),
            severity: "Info",
          },
          ...prev.securityLogs,
        ],
      };
    });

    showToast(
      "Meta Account Connected",
      `${newAccount.name}: ${synced.campaigns.length} campaigns, ${synced.adSets.length} ad sets, ${synced.ads.length} ads, ${synced.mediaAssets.length} media, ${synced.leads.length} leads.`
    );
    if (typeof newAccount.adsFund === "number" && newAccount.adsFund < LOW_FUND_THRESHOLD) {
      showToast(
        "Low Ads Fund Alert (< 50)",
        `${newAccount.clientName} (${newAccount.clientId}) · ${newAccount.id} remaining fund: ${formatFundValue(newAccount.adsFund, newAccount.currency)}.`,
        "warning"
      );
    }
  };

  const updateIntegrationSettings = (patch: Partial<IntegrationSettings>) => {
    setState((prev) => ({
      ...prev,
      integrationSettings: {
        ...prev.integrationSettings,
        ...patch,
      },
    }));
    showToast("Integration settings saved", "Meta Marketing API preferences updated.");
  };

  const addCampaign: AdPilotContextValue["addCampaign"] = (input) => {
    const created: Campaign = {
      ...input,
      id: `cmp_${Math.floor(91000 + Math.random() * 8999)}`,
      spent: 0,
      results: 0,
      cpl: 0,
      roas: 0,
      frequency: 1.0,
      cpm: 0,
      cpc: 0,
      ctr: 0,
      impressions: 0,
      reach: 0,
      clicks: 0,
    };
    setState((prev) => ({
      ...prev,
      campaigns: [created, ...prev.campaigns],
    }));
    showToast(
      created.status === "Draft" ? "Campaign draft saved" : "Campaign submitted",
      `${created.name} added to ${created.clientName}.`
    );
    return created;
  };

  const updateCampaign = (id: string, patch: Partial<Campaign>) => {
    const existing = state.campaigns.find((c) => c.id === id);
    const token = getActiveMetaToken();
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(
        id,
        { name: patch.name, status: patch.status, dailyBudgetMajor: patch.dailyBudget },
        token
      ).catch((err) => {
        if (existing) {
          setState((prev) => ({
            ...prev,
            campaigns: prev.campaigns.map((c) => (c.id === id ? existing : c)),
          }));
        }
        showToast(
          "Meta Ads update failed",
          err instanceof Error ? err.message : "Could not sync update to Meta Ads Manager.",
          "warning"
        );
      });
    }
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Updated campaign ${patch.name ?? existing?.name ?? id} (${id})`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Campaign updated", "Changes saved.");
  };

  const toggleCampaignStatus = (id: string) => {
    const existing = state.campaigns.find((c) => c.id === id);
    if (!existing) return;
    const prevStatus = existing.status;
    const nextStatus: Campaign["status"] = prevStatus === "Active" ? "Paused" : "Active";
    const token = getActiveMetaToken();
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(id, { status: nextStatus }, token).catch((err) => {
        setState((prev) => ({
          ...prev,
          campaigns: prev.campaigns.map((c) => (c.id === id ? { ...c, status: prevStatus } : c)),
        }));
        showToast(
          "Meta Ads status sync failed",
          err instanceof Error ? err.message : "Could not update status on Meta.",
          "warning"
        );
      });
    }
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => (c.id === id ? { ...c, status: nextStatus } : c)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Set campaign ${existing.name} (${id}) status to ${nextStatus}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Campaign ${nextStatus}`, `Updated campaign status to ${nextStatus}.`);
  };

  const duplicateCampaign = (id: string): Campaign | null => {
    const source = state.campaigns.find((c) => c.id === id);
    if (!source) return null;
    const copy: Campaign = {
      ...source,
      id: `cmp_${Math.floor(91000 + Math.random() * 8999)}`,
      name: `${source.name} (Copy)`,
      status: "Draft",
      spent: 0,
      results: 0,
      cpl: 0,
      roas: 0,
      impressions: 0,
      reach: 0,
      clicks: 0,
    };
    setState((prev) => ({
      ...prev,
      campaigns: [copy, ...prev.campaigns],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Duplicated campaign ${source.name} as ${copy.id} (Draft)`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Campaign duplicated", `Created draft "${copy.name}".`);
    return copy;
  };

  const deleteCampaign = async (
    id: string,
    options?: { silent?: boolean }
  ): Promise<boolean> => {
    const target = state.campaigns.find((c) => c.id === id);
    if (!target) return false;

    const isMetaCampaign = target.status !== "Draft" && /^\d+$/.test(id);
    if (isMetaCampaign && !options?.silent) {
      const token = getActiveMetaToken();
      if (!token) {
        showToast(
          "Meta reconnect required",
          "Connect your Meta token under Integrations to delete live campaigns on Meta.",
          "warning"
        );
        return false;
      }
      try {
        await deleteMetaObjectOnGraph(id, token);
      } catch (err) {
        showToast(
          "Meta campaign delete failed",
          err instanceof Error ? err.message : "Could not delete campaign on Meta Ads.",
          "warning"
        );
        return false;
      }
    }

    setState(
      (prev) => ({
        ...prev,
        campaigns: prev.campaigns.filter((c) => c.id !== id),
        adSets: prev.adSets.filter((s) => s.campaignId !== id),
        ads: prev.ads.filter((ad) => ad.campaignId !== id),
        ...(options?.silent
          ? {}
          : {
              securityLogs: [
                {
                  id: `sec-${Date.now()}`,
                  timestamp: "Just now",
                  actor: getAuditActor(),
                  event: `Deleted ${isMetaCampaign ? "Meta campaign" : "campaign draft"} ${target.name} (${id})`,
                  ipAddress: getAuditIp(),
                  severity: isMetaCampaign ? ("Warning" as const) : ("Info" as const),
                },
                ...prev.securityLogs,
              ],
            }),
      }),
      { immediate: true }
    );
    if (!options?.silent) {
      showToast(
        isMetaCampaign ? "Campaign deleted" : "Draft deleted",
        isMetaCampaign
          ? `Removed "${target.name}" (${id}) from Meta Ads and AdPilot.`
          : `Removed "${target.name}" and its local ad set & ad.`
      );
    }
    return true;
  };

  const addAdSet: AdPilotContextValue["addAdSet"] = (input) => {
    const created: AdSet = {
      ...input,
      id: `adset-${Date.now()}`,
      spent: 0,
      reach: 0,
      impressions: 0,
      clicks: 0,
      results: 0,
      resultsLabel: `0 ${input.optimizationGoal}`,
      cpl: 0,
      ctr: 0,
    };
    setState((prev) => ({
      ...prev,
      adSets: [created, ...prev.adSets],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Created ad set ${created.name} under ${created.campaignName}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Ad Set created", created.name);
    return created;
  };

  const updateAdSet = (id: string, patch: Partial<AdSet>) => {
    const existing = state.adSets.find((s) => s.id === id);
    const token = getActiveMetaToken();
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(
        id,
        { name: patch.name, status: patch.status, dailyBudgetMajor: patch.dailyBudget },
        token
      ).catch((err) => {
        if (existing) {
          setState((prev) => ({
            ...prev,
            adSets: prev.adSets.map((s) => (s.id === id ? existing : s)),
          }));
        }
        showToast(
          "Meta Ad Set update failed",
          err instanceof Error ? err.message : "Could not sync ad set changes to Meta.",
          "warning"
        );
      });
    }
    setState((prev) => ({
      ...prev,
      adSets: prev.adSets.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Updated ad set ${patch.name ?? existing?.name ?? id}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Ad Set updated", "Targeting and budget changes saved.");
  };

  const toggleAdSetStatus = (id: string) => {
    const existing = state.adSets.find((s) => s.id === id);
    if (!existing) return;
    const prevStatus = existing.status;
    const nextStatus: AdSet["status"] = prevStatus === "Active" ? "Paused" : "Active";
    const token = getActiveMetaToken();
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(id, { status: nextStatus }, token).catch((err) => {
        setState((prev) => ({
          ...prev,
          adSets: prev.adSets.map((s) => (s.id === id ? { ...s, status: prevStatus } : s)),
        }));
        showToast(
          "Meta Ad Set status sync failed",
          err instanceof Error ? err.message : "Could not update ad set status on Meta.",
          "warning"
        );
      });
    }
    setState((prev) => ({
      ...prev,
      adSets: prev.adSets.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Set ad set ${existing.name} status to ${nextStatus}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Ad Set ${nextStatus}`, `${existing.name} is now ${nextStatus}.`);
  };

  const addAd: AdPilotContextValue["addAd"] = (input) => {
    const created: AdCreative = {
      ...input,
      id: `ad-${Date.now()}`,
      impressions: 0,
      clicks: 0,
      ctr: 0,
      spent: 0,
      leads: 0,
      thumbstopRate: 0,
    };
    setState((prev) => ({
      ...prev,
      ads: [created, ...prev.ads],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Created advertisement ${created.name} for ${created.clientName}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Advertisement saved", `${created.name} added to Ads & Creatives.`);
    return created;
  };

  const updateAd = (id: string, patch: Partial<AdCreative>) => {
    const existing = state.ads.find((a) => a.id === id);
    const token = getActiveMetaToken();
    if (token && /^\d+$/.test(id) && (patch.name || patch.status)) {
      void updateMetaObjectOnGraph(
        id,
        { name: patch.name, status: patch.status },
        token
      ).catch((err) => {
        if (existing) {
          setState((prev) => ({
            ...prev,
            ads: prev.ads.map((a) => (a.id === id ? existing : a)),
          }));
        }
        showToast(
          "Meta Ad update failed",
          err instanceof Error ? err.message : "Could not sync ad changes to Meta.",
          "warning"
        );
      });
    }
    setState((prev) => ({
      ...prev,
      ads: prev.ads.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Updated creative copy for ${patch.name ?? existing?.name ?? id}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Advertisement updated", "Creative copy and identity saved.");
  };

  const toggleAdStatus = (id: string) => {
    const existing = state.ads.find((a) => a.id === id);
    if (!existing) return;
    const prevStatus = existing.status;
    const nextStatus: AdCreative["status"] = prevStatus === "Active" ? "Paused" : "Active";
    const token = getActiveMetaToken();
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(id, { status: nextStatus }, token).catch((err) => {
        setState((prev) => ({
          ...prev,
          ads: prev.ads.map((a) => (a.id === id ? { ...a, status: prevStatus } : a)),
        }));
        showToast(
          "Meta Ad status sync failed",
          err instanceof Error ? err.message : "Could not update ad status on Meta.",
          "warning"
        );
      });
    }
    setState((prev) => ({
      ...prev,
      ads: prev.ads.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Set advertisement ${existing.name} status to ${nextStatus}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Advertisement ${nextStatus}`, `${existing.name} is now ${nextStatus}.`);
  };

  const addMediaAsset: AdPilotContextValue["addMediaAsset"] = (input) => {
    const created: MediaAsset = {
      ...input,
      id: `med-${Date.now()}`,
      uploadedAt: "Just now",
    };
    setState((prev) => ({
      ...prev,
      mediaAssets: [created, ...prev.mediaAssets],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Uploaded creative asset ${created.filename} (${created.type}) for ${created.clientName}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Asset uploaded", `${created.filename} added to Media Library.`);
    return created;
  };

  const deleteMediaAsset: AdPilotContextValue["deleteMediaAsset"] = (id) => {
    const existing = state.mediaAssets.find((m) => m.id === id);
    if (!existing) return;
    setState((prev) => ({
      ...prev,
      mediaAssets: prev.mediaAssets.filter((m) => m.id !== id),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Deleted media asset ${existing.filename} from ${existing.clientName}`,
          ipAddress: getAuditIp(),
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Asset deleted", `${existing.filename} removed from Media Library.`);
  };

  const executeCampaignAiAction = (
    campaignId: string | undefined,
    actionType: "update_budget" | "pause_campaign" | "resume_campaign" | undefined,
    suggestedDailyBudget?: number
  ): { appliedMeta: boolean; patch?: Partial<Campaign> } => {
    if (!campaignId || !actionType) return { appliedMeta: false };
    const prevCampaign = state.campaigns.find((c) => c.id === campaignId);
    const patch: Partial<Campaign> = {};
    if (actionType === "pause_campaign") patch.status = "Paused";
    if (actionType === "resume_campaign") patch.status = "Active";
    if (actionType === "update_budget" && suggestedDailyBudget && suggestedDailyBudget > 0) {
      patch.dailyBudget = suggestedDailyBudget;
    }
    if (Object.keys(patch).length === 0) return { appliedMeta: false };

    const token = getActiveMetaToken();
    const isRealMetaId = Boolean(token && /^\d+$/.test(campaignId));
    if (isRealMetaId && token) {
      void updateMetaObjectOnGraph(
        campaignId,
        { status: patch.status, dailyBudgetMajor: patch.dailyBudget },
        token
      ).catch((err) => {
        if (prevCampaign) {
          setState((prev) => ({
            ...prev,
            campaigns: prev.campaigns.map((c) => (c.id === campaignId ? prevCampaign : c)),
          }));
        }
        showToast(
          "Meta Ads update failed",
          err instanceof Error ? err.message : "Could not sync AI change to Meta Ads Manager.",
          "warning"
        );
      });
    }
    return { appliedMeta: isRealMetaId, patch };
  };

  const applyRecommendation = (id: string) => {
    const rec = state.recommendations.find((r) => r.id === id);
    const { patch } = executeCampaignAiAction(
      rec?.campaignId,
      rec?.actionType && rec.actionType !== "review" ? rec.actionType : undefined,
      rec?.suggestedDailyBudget
    );

    setState((prev) => ({
      ...prev,
      recommendations: prev.recommendations.map((r) =>
        r.id === id ? { ...r, status: "Applied" } : r
      ),
      campaigns:
        patch && rec?.campaignId
          ? prev.campaigns.map((c) => (c.id === rec.campaignId ? { ...c, ...patch } : c))
          : prev.campaigns,
      appliedDiagnosticIds:
        rec?.campaignId && !prev.appliedDiagnosticIds.includes(rec.campaignId)
          ? [...prev.appliedDiagnosticIds, rec.campaignId]
          : prev.appliedDiagnosticIds,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Applied AI recommendation: ${rec?.title ?? id}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("AI recommendation applied", rec?.title || "Optimization applied.");
  };

  const dismissRecommendation = (id: string) => {
    const rec = state.recommendations.find((r) => r.id === id);
    setState((prev) => ({
      ...prev,
      recommendations: prev.recommendations.map((r) =>
        r.id === id ? { ...r, status: "Dismissed" } : r
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Dismissed AI recommendation: ${rec?.title ?? id}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Recommendation dismissed", undefined, "info");
  };

  const refreshRecommendations = () => {
    const scopeCampaigns = filteredCampaigns.length > 0 ? filteredCampaigns : state.campaigns;
    const scopeAdSets = filteredAdSets.length > 0 ? filteredAdSets : state.adSets;
    const scopeAds = filteredAds.length > 0 ? filteredAds : state.ads;
    const fresh = generateLiveRecommendations(scopeCampaigns, scopeAdSets, scopeAds);

    setState((prev) => {
      const existingStatusById = new Map(prev.recommendations.map((r) => [r.id, r.status]));
      const merged = fresh.map((rec) => {
        const prevStatus = existingStatusById.get(rec.id);
        return prevStatus === "Applied" ? { ...rec, status: "Applied" as const } : rec;
      });
      return {
        ...prev,
        recommendations: merged,
      };
    });
    showToast(
      "AI Scan complete",
      `Generated ${fresh.length} recommendation(s) from ${scopeCampaigns.length} Meta campaign(s).`
    );
  };

  const applyBudgetAllocation = (monthlyBudget: number, priority: string) => {
    const scope = (filteredCampaigns.length > 0 ? filteredCampaigns : state.campaigns).filter(
      (c) => c.status !== "Draft"
    );
    const totalDailyTarget = Math.max(100, Math.round(monthlyBudget / 30));

    let updatedCount = 0;
    const updatedBudgets = new Map<string, number>();

    if (scope.length > 0) {
      const weights = scope.map((c) => {
        if (priority.toLowerCase().includes("roas")) {
          return Math.max(0.5, c.roas || 1);
        }
        if (priority.toLowerCase().includes("cpl")) {
          return c.cpl > 0 ? Math.max(0.5, 1000 / c.cpl) : 1;
        }
        return Math.max(1, c.results || 1);
      });
      const weightSum = weights.reduce((s, w) => s + w, 0) || scope.length;

      scope.forEach((c, idx) => {
        const share = weights[idx] / weightSum;
        const targetDaily = Math.max(100, Math.round(totalDailyTarget * share));
        if (targetDaily !== c.dailyBudget) {
          executeCampaignAiAction(c.id, "update_budget", targetDaily);
          updatedBudgets.set(c.id, targetDaily);
          updatedCount += 1;
        }
      });
    }

    setState((prev) => ({
      ...prev,
      campaigns:
        updatedBudgets.size > 0
          ? prev.campaigns.map((c) => {
              const nextDaily = updatedBudgets.get(c.id);
              return nextDaily ? { ...c, dailyBudget: nextDaily } : c;
            })
          : prev.campaigns,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: getAuditTimestamp(),
          actor: getAuditActor(),
          event: `Applied AI Budget Planner (${formatINR(monthlyBudget)}/mo · ${priority}) across ${updatedCount} campaign(s)`,
          ipAddress: user?.uid ? `uid:${user.uid.slice(0, 8)}` : "local",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      "Budget allocation applied",
      updatedCount > 0
        ? `Updated daily budgets across ${updatedCount} campaign(s) for ${formatINR(monthlyBudget)}/mo (${priority}).`
        : `All campaign budgets already match ${formatINR(monthlyBudget)}/mo (${priority}).`
    );
  };

  const runAutomationEvaluation = () => {
    const scopeCampaigns = filteredCampaigns.length > 0 ? filteredCampaigns : state.campaigns;
    const started = Date.now();
    const res = evaluateAutomationRules(
      state.automationRules,
      scopeCampaigns,
      state.pendingApprovals
    );

    const autoCampaignPatches = new Map<string, Partial<Campaign>>();
    const autoExecutionLogs: AutomationExecutionLog[] = [];
    const ruleIncrementCounts = new Map<string, number>();

    for (const act of res.autoActions) {
      const { patch } = executeCampaignAiAction(
        act.campaignId,
        act.actionType,
        act.suggestedDailyBudget
      );
      if (patch) {
        autoCampaignPatches.set(act.campaignId, patch);
      }
      ruleIncrementCounts.set(act.ruleId, (ruleIncrementCounts.get(act.ruleId) ?? 0) + 1);
      autoExecutionLogs.push({
        id: `log-auto-${Date.now()}-${autoExecutionLogs.length}`,
        ruleName: act.ruleName,
        triggerTime: new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        targetCampaign: act.campaignName,
        action: act.actionLabel,
        approvalStatus: "Auto-Approved",
        executionResult: "Success",
        details: `${act.reason} (Execute guardrail applied)`,
      });
    }

    for (const log of res.observeLogs) {
      const matchedRule = state.automationRules.find((r) => r.name === log.ruleName);
      if (matchedRule) {
        ruleIncrementCounts.set(
          matchedRule.id,
          (ruleIncrementCounts.get(matchedRule.id) ?? 0) + 1
        );
      }
    }

    void recordAutomatedAuditRun(scopeCampaigns.length, Math.max(12, Date.now() - started));

    setState((prev) => ({
      ...prev,
      campaigns:
        autoCampaignPatches.size > 0
          ? prev.campaigns.map((c) => {
              const p = autoCampaignPatches.get(c.id);
              return p ? { ...c, ...p } : c;
            })
          : prev.campaigns,
      automationRules: prev.automationRules.map((r) => {
        const inc = ruleIncrementCounts.get(r.id) ?? 0;
        return inc > 0 ? { ...r, executions: r.executions + inc } : r;
      }),
      pendingApprovals: [...res.newApprovals, ...prev.pendingApprovals],
      executionLogs: [
        ...autoExecutionLogs,
        ...res.pendingLogs,
        ...res.observeLogs,
        ...prev.executionLogs,
      ].slice(0, 120),
      notifications: [...res.notifications, ...prev.notifications].slice(0, 80),
      securityLogs:
        res.matchedRulesCount > 0
          ? [
              {
                id: `sec-${Date.now()}`,
                timestamp: getAuditTimestamp(),
                actor: getAuditActor(),
                event: `Evaluated automation rules: ${res.matchedRulesCount} triggered (${res.newApprovals.length} queued, ${res.autoActions.length} executed)`,
                ipAddress: user?.uid ? `uid:${user.uid.slice(0, 8)}` : "local",
                severity: res.autoActions.length > 0 ? "Warning" : "Info",
              },
              ...prev.securityLogs,
            ]
          : prev.securityLogs,
    }));

    showToast(
      res.matchedRulesCount > 0 ? "Automation rules evaluated" : "No rule conditions triggered",
      res.matchedRulesCount > 0
        ? `${res.autoActions.length} executed, ${res.newApprovals.length} queued for approval, ${res.observeLogs.length} alert(s).`
        : `Checked ${state.automationRules.filter((r) => r.status === "Active").length} active rule(s) against ${scopeCampaigns.length} campaign(s).`
    );

    return {
      matched: res.matchedRulesCount,
      approvalsQueued: res.newApprovals.length,
      autoExecuted: res.autoActions.length,
    };
  };

  const toggleRuleStatus = (id: string) => {
    const existing = state.automationRules.find((r) => r.id === id);
    const nextStatus: AutomationRule["status"] =
      existing?.status === "Active" ? "Paused" : "Active";
    setState((prev) => ({
      ...prev,
      automationRules: prev.automationRules.map((r) =>
        r.id === id ? { ...r, status: nextStatus } : r
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Set automation rule ${existing?.name ?? id} status to ${nextStatus}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Automation rule ${nextStatus}`, `${existing?.name ?? id} is now ${nextStatus}.`);
  };

  const addAutomationRule: AdPilotContextValue["addAutomationRule"] = (input) => {
    const created: AutomationRule = {
      ...input,
      id: `rule-${Date.now()}`,
      executions: 0,
      status: "Active",
      spendLimitGuardrail:
        input.safetyMode === "Observe"
          ? "Read-only"
          : input.safetyMode === "Recommend"
            ? "Approval Required"
            : "Max ₹10,000/day shift",
      nodes: [
        { step: 1, kind: "TRIGGER", title: input.trigger, subtitle: "Checked every 1 hour" },
        { step: 2, kind: "CONDITION", title: "Spend > ₹3,000", subtitle: "Status = Active · Last 24h" },
        { step: 3, kind: "AI ANALYSIS", title: "AdPilot AI Audit", subtitle: "Diagnose efficiency signals" },
        { step: 4, kind: "APPROVAL", title: "Safety Gate", subtitle: `Mode: ${input.safetyMode}` },
        { step: 5, kind: "ACTION", title: "Adjust Budget / Notify", subtitle: "Log to execution history" },
      ],
    };
    setState((prev) => ({
      ...prev,
      automationRules: [created, ...prev.automationRules],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Created automation workflow ${created.name} (${created.safetyMode})`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Automation workflow created", created.name);
    return created;
  };

  const updateRuleNodes = (id: string, nodes: WorkflowNode[], enable = true) => {
    const existing = state.automationRules.find((r) => r.id === id);
    setState((prev) => ({
      ...prev,
      automationRules: prev.automationRules.map((r) =>
        r.id === id ? { ...r, nodes, status: enable ? "Active" : r.status } : r
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Saved & enabled workflow nodes for ${existing?.name ?? id}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Workflow saved & enabled", "Automation rule pipeline updated.");
  };

  const approvePendingAction = (id: string) => {
    const item = state.pendingApprovals.find((a) => a.id === id);
    if (!item || item.status !== "Pending") return;

    let actionType: "update_budget" | "pause_campaign" | "resume_campaign" | undefined;
    let suggestedDailyBudget: number | undefined;
    const actionLower = item.proposedAction.toLowerCase();
    if (actionLower.includes("pause")) {
      actionType = "pause_campaign";
    } else if (actionLower.includes("resume") || actionLower.includes("activate")) {
      actionType = "resume_campaign";
    } else {
      const budgetMatch = item.proposedAction.match(/₹\s*([0-9][0-9,]*(?:\.[0-9]+)?)/);
      if (budgetMatch?.[1]) {
        const parsed = Number(budgetMatch[1].replace(/,/g, ""));
        if (Number.isFinite(parsed) && parsed > 0) {
          actionType = "update_budget";
          suggestedDailyBudget = parsed;
        }
      }
    }

    const { patch } = executeCampaignAiAction(item.campaignId, actionType, suggestedDailyBudget);
    void recordAutomatedAuditRun(1, 14);

    setState((prev) => {
      const hasAwaitingRow = prev.executionLogs.some(
        (l) =>
          l.executionResult === "Awaiting Approval" &&
          l.ruleName === item.ruleName &&
          l.targetCampaign === item.campaignName
      );
      const updatedLogs = hasAwaitingRow
        ? prev.executionLogs.map((l) =>
            l.executionResult === "Awaiting Approval" &&
            l.ruleName === item.ruleName &&
            l.targetCampaign === item.campaignName
              ? {
                  ...l,
                  triggerTime: "Just now",
                  action: item.proposedAction,
                  approvalStatus: "Approved" as const,
                  executionResult: "Success" as const,
                  details: "Approved by Workspace User",
                }
              : l
          )
        : [
            {
              id: `log-${Date.now()}`,
              ruleName: item.ruleName,
              triggerTime: "Just now",
              targetCampaign: item.campaignName,
              action: item.proposedAction,
              approvalStatus: "Approved" as const,
              executionResult: "Success" as const,
              details: "Approved by Workspace User",
            },
            ...prev.executionLogs,
          ];

      return {
        ...prev,
        pendingApprovals: prev.pendingApprovals.map((a) =>
          a.id === id ? { ...a, status: "Approved" } : a
        ),
        campaigns: prev.campaigns.map((c) => {
          if (patch && item.campaignId && c.id === item.campaignId) {
            return { ...c, ...patch };
          }
          if (item.id === "app-1" && c.id === "cmp_90188") {
            return { ...c, dailyBudget: 3825 };
          }
          return c;
        }),
        automationRules: prev.automationRules.map((r) =>
          r.id === item.ruleId ? { ...r, executions: r.executions + 1 } : r
        ),
        executionLogs: updatedLogs,
        securityLogs: [
          {
            id: `sec-${Date.now()}`,
            timestamp: "Just now",
            actor: getAuditActor(),
            event: `Approved automation action "${item.proposedAction}" for ${item.campaignName}`,
            ipAddress: getAuditIp(),
            severity: "Info",
          },
          ...prev.securityLogs,
        ],
      };
    });
    showToast("Action approved", `${item.proposedAction} executed.`);
  };

  const rejectPendingAction = (id: string) => {
    const item = state.pendingApprovals.find((a) => a.id === id);
    if (!item || item.status !== "Pending") return;
    setState((prev) => {
      const hasAwaitingRow = prev.executionLogs.some(
        (l) =>
          l.executionResult === "Awaiting Approval" &&
          l.ruleName === item.ruleName &&
          l.targetCampaign === item.campaignName
      );
      const updatedLogs = hasAwaitingRow
        ? prev.executionLogs.map((l) =>
            l.executionResult === "Awaiting Approval" &&
            l.ruleName === item.ruleName &&
            l.targetCampaign === item.campaignName
              ? {
                  ...l,
                  triggerTime: "Just now",
                  action: item.proposedAction,
                  approvalStatus: "Rejected" as const,
                  executionResult: "Rejected" as const,
                  details: "Rejected by Workspace User",
                }
              : l
          )
        : [
            {
              id: `log-${Date.now()}`,
              ruleName: item.ruleName,
              triggerTime: "Just now",
              targetCampaign: item.campaignName,
              action: item.proposedAction,
              approvalStatus: "Rejected" as const,
              executionResult: "Rejected" as const,
              details: "Rejected by Workspace User",
            },
            ...prev.executionLogs,
          ];

      return {
        ...prev,
        pendingApprovals: prev.pendingApprovals.map((a) =>
          a.id === id ? { ...a, status: "Rejected" } : a
        ),
        executionLogs: updatedLogs,
        securityLogs: [
          {
            id: `sec-${Date.now()}`,
            timestamp: "Just now",
            actor: getAuditActor(),
            event: `Rejected automation action "${item.proposedAction}" for ${item.campaignName}`,
            ipAddress: getAuditIp(),
            severity: "Info",
          },
          ...prev.securityLogs,
        ],
      };
    });
    showToast("Action rejected", item.proposedAction, "info");
  };

  const addLead: AdPilotContextValue["addLead"] = ({
    name,
    phone,
    email,
    clientId,
    campaignName,
  }) => {
    const client = state.clients.find((c) => c.id === clientId) || state.clients[0];
    const resolvedClientId = client?.id ?? (clientId || "default");
    const resolvedClientName = client?.name ?? "General";
    const clientCampaign = state.campaigns.find((c) => c.clientId === resolvedClientId);
    const resolvedCampaign = campaignName || clientCampaign?.name || "Manual Entry";
    const created: Lead = {
      id: `lead-${Date.now()}`,
      name,
      phone,
      email: email || "",
      source: "Manual Entry",
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      campaignName: resolvedCampaign,
      adName: "Direct Workspace Lead",
      assignedTo: "Unassigned",
      status: "New",
      estimatedValue: 0,
      capturedAgo: "Just now",
      followUpDate: "Not scheduled",
      activities: [
        {
          id: `act-${Date.now()}`,
          timestamp: "Just now",
          text: `Lead manually recorded in ${resolvedClientName} workspace.`,
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      leads: [created, ...prev.leads],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Added lead ${created.name} for ${resolvedClientName}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Lead added", `${created.name} added to ${resolvedClientName}.`);
    return created;
  };

  const moveLeadStage = (leadId: string, stage: LeadStage) => {
    const existing = state.leads.find((l) => l.id === leadId);
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              status: stage,
              followUpDate: stage === "Converted" ? "Completed" : l.followUpDate,
              activities: [
                {
                  id: `act-${Date.now()}`,
                  timestamp: "Just now",
                  text: `Stage updated to ${stage}.`,
                },
                ...l.activities,
              ],
            }
          : l
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Moved lead ${existing?.name ?? leadId} to stage ${stage}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Moved to ${stage}`);
  };

  const assignLead = (leadId: string, assignee: string) => {
    const existing = state.leads.find((l) => l.id === leadId);
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              assignedTo: assignee,
              activities: [
                {
                  id: `act-${Date.now()}`,
                  timestamp: "Just now",
                  text: `Lead assigned to ${assignee}.`,
                },
                ...l.activities,
              ],
            }
          : l
      ),
      followUps: prev.followUps.map((f) =>
        f.leadId === leadId ? { ...f, owner: assignee } : f
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Assigned lead ${existing?.name ?? leadId} to ${assignee}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Lead assigned", `Assigned to ${assignee}.`);
  };

  const addLeadNote = (leadId: string, text: string) => {
    if (!text.trim()) return;
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              activities: [
                {
                  id: `act-${Date.now()}`,
                  timestamp: "Just now",
                  text: text.trim(),
                },
                ...l.activities,
              ],
            }
          : l
      ),
    }));
    showToast("Follow-up note saved");
  };

  const completeFollowUp = (followUpId: string) => {
    const existing = state.followUps.find((f) => f.id === followUpId);
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === followUpId ? { ...f, priority: "Completed" } : f
      ),
      leads: existing
        ? prev.leads.map((l) =>
            l.id === existing.leadId
              ? {
                  ...l,
                  followUpDate: "Completed",
                  activities: [
                    {
                      id: `act-${Date.now()}`,
                      timestamp: "Just now",
                      text: `Follow-up (${existing.channel}) marked completed.`,
                    },
                    ...l.activities,
                  ],
                }
              : l
          )
        : prev.leads,
    }));
    showToast("Follow-up marked complete");
  };

  const rescheduleFollowUp = (followUpId: string, newDate: string) => {
    const existing = state.followUps.find((f) => f.id === followUpId);
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === followUpId
          ? { ...f, followUpDate: newDate, priority: "Scheduled" }
          : f
      ),
      leads: existing
        ? prev.leads.map((l) =>
            l.id === existing.leadId
              ? {
                  ...l,
                  followUpDate: newDate,
                  activities: [
                    {
                      id: `act-${Date.now()}`,
                      timestamp: "Just now",
                      text: `Follow-up rescheduled to ${newDate}.`,
                    },
                    ...l.activities,
                  ],
                }
              : l
          )
        : prev.leads,
    }));
    showToast("Follow-up rescheduled", newDate);
  };

  const addAiThread = (title = "New Portfolio Analysis") => {
    const thread: AIChatThread = {
      id: `thread-${Date.now()}`,
      title,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: "assistant",
          timestamp: "Live Data Engine",
          content:
            "Hello! I'm **AdPilot AI**. Ask me to analyze your campaigns, compare CPLs, or guide your next Reel creative.",
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      aiThreads: [thread, ...prev.aiThreads],
    }));
    return thread;
  };

  const deleteAiThread = (threadId: string) => {
    setState((prev) => ({
      ...prev,
      aiThreads: prev.aiThreads.filter((t) => t.id !== threadId),
    }));
    showToast("Conversation deleted", undefined, "info");
  };

  const deleteAiMessage = (threadId: string, messageId: string) => {
    setState((prev) => ({
      ...prev,
      aiThreads: prev.aiThreads.map((t) =>
        t.id === threadId
          ? { ...t, messages: t.messages.filter((m) => m.id !== messageId) }
          : t
      ),
    }));
  };

  const sendAiMessage: AdPilotContextValue["sendAiMessage"] = async (threadId, prompt) => {
    const trimmed = prompt.trim();
    if (!trimmed) return threadId ?? "";

    const existingThread = threadId
      ? state.aiThreads.find((t) => t.id === threadId)
      : state.aiThreads[0];

    const targetThreadId = existingThread?.id ?? `thread-${Date.now()}`;
    const userMsg = {
      id: `u-${Date.now()}`,
      sender: "user" as const,
      timestamp: "Just now",
      content: trimmed,
    };

    const scopeCampaigns = filteredCampaigns.length > 0 ? filteredCampaigns : state.campaigns;
    const scopeAdSets = filteredAdSets.length > 0 ? filteredAdSets : state.adSets;
    const scopeAds = filteredAds.length > 0 ? filteredAds : state.ads;
    const scopeAccounts = filteredAccounts.length > 0 ? filteredAccounts : state.adAccounts;
    const scopeLeads = filteredLeads.length > 0 ? filteredLeads : state.leads;

    const snapshot = buildWorkspaceAISnapshot({
      dateRangeLabel: dateRange,
      accounts: scopeAccounts,
      campaigns: scopeCampaigns,
      adSets: scopeAdSets,
      ads: scopeAds,
      dailyTrendPoints,
      leads: scopeLeads,
    });

    if (!existingThread) {
      const createdThread: AIChatThread = {
        id: targetThreadId,
        title: trimmed.slice(0, 28),
        messages: [
          {
            id: `m-${Date.now() - 1}`,
            sender: "assistant",
            timestamp: "Live Data Engine",
            content:
              "Hello! I'm **AdPilot AI**. Analyzing your connected Meta campaigns, ad sets, creatives, and daily trends.",
          },
          userMsg,
        ],
      };
      setState((prev) => ({
        ...prev,
        aiThreads: [createdThread, ...prev.aiThreads],
      }));
    } else {
      setState((prev) => ({
        ...prev,
        aiThreads: prev.aiThreads.map((t) =>
          t.id === targetThreadId
            ? {
                ...t,
                title: t.messages.length <= 1 ? trimmed.slice(0, 28) : t.title,
                messages: [...t.messages, userMsg],
              }
            : t
        ),
      }));
    }

    setAiResponding(true);
    let replyText = "";
    let rec: AIChatThread["messages"][number]["recommendation"] | undefined;
    let sourceLabel = "Live Data Engine";

    try {
      const endpoint = process.env.NEXT_PUBLIC_AI_ANALYST_URL?.trim() || "/api/ai-analyst";
      const idToken = user ? await user.getIdToken() : "";
      if (idToken) {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            prompt: trimmed,
            history: (existingThread?.messages ?? []).slice(-6).map((m) => ({
              sender: m.sender,
              content: m.content,
            })),
            workspaceContext: snapshot,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            reply?: string;
            recommendation?: AIChatThread["messages"][number]["recommendation"] | null;
          };
          if (json.reply) {
            replyText = json.reply;
            rec = json.recommendation ?? undefined;
            sourceLabel = "Gemini Live";
          }
        } else {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string; details?: string };
          console.warn("ai-analyst fallback:", res.status, errJson.error || errJson.details || "");
        }
      }
    } catch {
      // Fall back to deterministic live-data reply below
    }

    if (!replyText) {
      const fallback = buildLocalLiveReply(trimmed, snapshot);
      replyText = fallback.content;
      rec = fallback.recommendation;
    }

    const aiMsg = {
      id: `a-${Date.now() + 1}`,
      sender: "assistant" as const,
      timestamp: sourceLabel,
      content: replyText,
      recommendation: rec,
    };

    setState((prev) => ({
      ...prev,
      aiThreads: prev.aiThreads.map((t) =>
        t.id === targetThreadId
          ? { ...t, messages: [...t.messages, aiMsg] }
          : t
      ),
    }));
    setAiResponding(false);
    return targetThreadId;
  };

  const generateAiCampaignBlueprint: AdPilotContextValue["generateAiCampaignBlueprint"] = async (
    brief,
    mediaFrames,
    extraNotes
  ) => {
    const scopeCampaigns = filteredCampaigns.length > 0 ? filteredCampaigns : state.campaigns;
    const scopeAdSets = filteredAdSets.length > 0 ? filteredAdSets : state.adSets;
    const scopeAds = filteredAds.length > 0 ? filteredAds : state.ads;
    const scopeAccounts = filteredAccounts.length > 0 ? filteredAccounts : state.adAccounts;
    const scopeLeads = filteredLeads.length > 0 ? filteredLeads : state.leads;

    const snapshot = buildWorkspaceAISnapshot({
      dateRangeLabel: dateRange,
      accounts: scopeAccounts,
      campaigns: scopeCampaigns,
      adSets: scopeAdSets,
      ads: scopeAds,
      dailyTrendPoints,
      leads: scopeLeads,
    });

    try {
      const endpoint = process.env.NEXT_PUBLIC_AI_ANALYST_URL?.trim() || "/api/ai-analyst";
      const idToken = user ? await user.getIdToken() : "";
      if (idToken) {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            mode: "campaign_builder",
            prompt: extraNotes?.trim() || "",
            workspaceContext: snapshot,
            campaignBrief: brief,
            mediaFrames: mediaFrames ?? [],
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            blueprint?: Partial<AiCampaignBlueprint> | null;
          };
          if (json.blueprint && json.blueprint.campaign && json.blueprint.adSet && json.blueprint.adCreative) {
            const fallback = buildLocalCampaignBlueprint(brief, snapshot);
            return {
              ...fallback,
              ...json.blueprint,
              campaign: { ...fallback.campaign, ...json.blueprint.campaign },
              adSet: {
                ...fallback.adSet,
                ...json.blueprint.adSet,
                recommendedSchedule: json.blueprint.adSet.recommendedSchedule
                  ? {
                      ...fallback.adSet.recommendedSchedule,
                      ...json.blueprint.adSet.recommendedSchedule,
                      bestStartWindow:
                        fallback.adSet.recommendedSchedule?.bestStartWindow ??
                        json.blueprint.adSet.recommendedSchedule.bestStartWindow,
                      recommendedStartIso:
                        fallback.adSet.recommendedSchedule?.recommendedStartIso ??
                        json.blueprint.adSet.recommendedSchedule.recommendedStartIso,
                    }
                  : fallback.adSet.recommendedSchedule,
              },
              adCreative: { ...fallback.adCreative, ...json.blueprint.adCreative },
              whyThisLowersCpl:
                Array.isArray(json.blueprint.whyThisLowersCpl) &&
                json.blueprint.whyThisLowersCpl.length > 0
                  ? json.blueprint.whyThisLowersCpl
                  : fallback.whyThisLowersCpl,
              source: "Gemini Live Strategist",
            };
          }
        }
      }
    } catch {
      // Fall back to deterministic CPL blueprint engine
    }

    return buildLocalCampaignBlueprint(brief, snapshot);
  };

  const getActiveMetaCredentials = () => ({
    accessToken: getActiveMetaToken(),
    pages: getActiveMetaPages(),
  });

  const applyAiThreadRecommendation = (threadId: string, messageId: string) => {
    const thread = state.aiThreads.find((t) => t.id === threadId);
    const msg = thread?.messages.find((m) => m.id === messageId);
    const rec = msg?.recommendation;
    const { patch } = executeCampaignAiAction(
      rec?.campaignId,
      rec?.actionType,
      rec?.suggestedDailyBudget
    );

    setState((prev) => ({
      ...prev,
      campaigns:
        patch && rec?.campaignId
          ? prev.campaigns.map((c) => (c.id === rec.campaignId ? { ...c, ...patch } : c))
          : prev.campaigns,
      aiThreads: prev.aiThreads.map((t) =>
        t.id === threadId
          ? {
              ...t,
              messages: t.messages.map((m) =>
                m.id === messageId && m.recommendation
                  ? { ...m, recommendation: { ...m.recommendation, applied: true } }
                  : m
              ),
            }
          : t
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Applied AdPilot AI recommendation from thread "${thread?.title ?? threadId}"`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      "AI Recommendation applied",
      patch ? "Updated campaign on Meta Ads Manager." : "Optimization saved to workspace."
    );
  };

  const applyDiagnosticFix: AdPilotContextValue["applyDiagnosticFix"] = (
    campaignId,
    campaignName,
    fix
  ) => {
    if (state.appliedDiagnosticIds.includes(campaignId)) return;
    const actionType =
      fix?.actionType === "pause"
        ? "pause_campaign"
        : fix?.actionType === "reduce_budget" || fix?.actionType === "scale_budget"
          ? "update_budget"
          : undefined;
    const { patch } = executeCampaignAiAction(
      campaignId,
      actionType,
      fix?.suggestedDailyBudget
    );

    setState((prev) => ({
      ...prev,
      campaigns: patch
        ? prev.campaigns.map((c) => (c.id === campaignId ? { ...c, ...patch } : c))
        : prev.campaigns,
      appliedDiagnosticIds: [...prev.appliedDiagnosticIds, campaignId],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Applied AI diagnostic action (${fix?.actionType ?? "optimize"}) for ${campaignName}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      "Diagnostic fix applied",
      patch
        ? `Synced live Meta update for ${campaignName}.`
        : `Applied optimization for ${campaignName}.`
    );
  };

  const inviteTeamMember: AdPilotContextValue["inviteTeamMember"] = ({
    name,
    email,
    role,
    assignedClients,
  }) => {
    if (effectiveQuota && state.teamMembers.length >= effectiveQuota.seatLimit) {
      showToast(
        "Team seat quota reached",
        `Your ${effectiveQuota.plan} plan includes up to ${effectiveQuota.seatLimit} team seat(s). Contact your administrator to increase your seat limit.`,
        "warning"
      );
      return null;
    }
    const initials = name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    const created: TeamMember = {
      id: `tm-${Date.now()}`,
      name,
      initials,
      email,
      role,
      assignedClients,
      status: "Invited",
      lastActive: "Invite sent",
      activities: [
        {
          id: `ta-${Date.now()}`,
          timestamp: "Just now",
          action: "Workspace Invite Sent",
          workspace: selectedAgency,
          target: `Role: ${role}`,
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      teamMembers: [...prev.teamMembers, created],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: getAuditTimestamp(),
          actor: getAuditActor(),
          event: `Invited ${name} (${email}) as ${role}`,
          ipAddress: user?.uid ? `uid:${user.uid.slice(0, 8)}` : "local",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));

    if (isFirebaseConfigured() && user) {
      void user.getIdToken().then(async (idToken) => {
        const resp = await fetch("/api/send-email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            to: email,
            subject: `You're invited to ${selectedAgency} on AdPilot(e)`,
            text: `Hi ${name},\n\nYou have been invited to ${selectedAgency} with role "${role}". Sign in at ${window.location.origin}/login using ${email}.`,
            category: "auth",
          }),
        }).catch(() => null);
        if (resp?.ok) {
          const data = (await resp.json().catch(() => ({}))) as { sent?: boolean };
          if (data.sent) {
            showToast("Invite email delivered", `Sent workspace invitation to ${email}.`);
            return;
          }
        }
        showToast(
          "Member added to team",
          `${name} added as ${role} (share login URL manually if email provider is off).`,
          "info"
        );
      });
    } else {
      showToast("Member added to team", `${name} invited as ${role} (local session mode).`, "info");
    }
    return created;
  };

  const updateTeamMemberRole = (
    id: string,
    role: TeamMember["role"],
    assignedClients?: string[]
  ) => {
    const existing = state.teamMembers.find((m) => m.id === id);
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.map((m) =>
        m.id === id
          ? {
              ...m,
              role,
              assignedClients: assignedClients ?? m.assignedClients,
              activities: [
                {
                  id: `ta-${Date.now()}`,
                  timestamp: "Just now",
                  action: "Role Updated",
                  workspace: selectedAgency,
                  target: role,
                },
                ...(m.activities ?? []),
              ],
            }
          : m
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Changed role for ${existing?.name ?? id} to ${role}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Member role updated", `${existing?.name ?? id} is now ${role}.`);
  };

  const removeTeamMember = (id: string) => {
    const existing = state.teamMembers.find((m) => m.id === id);
    if (!existing) return;
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.filter((m) => m.id !== id),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Removed team member ${existing.name} (${existing.email})`,
          ipAddress: getAuditIp(),
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Team member removed", `${existing.name} access revoked.`, "warning");
  };

  const savePermissionMatrix = (rows: PermissionMatrixRow[]) => {
    setState((prev) => ({
      ...prev,
      permissionMatrix: rows,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: "Updated Role & Permission Matrix capability flags",
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Permission matrix saved", "Role access flags updated across workspace.");
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast("All notifications marked as read");
  };

  const addGeneratedReport: AdPilotContextValue["addGeneratedReport"] = (input) => {
    const created: GeneratedReport = {
      ...input,
      id: `rep-${Date.now()}`,
      generatedAt: "Just now",
    };
    setState((prev) => ({
      ...prev,
      reports: [created, ...prev.reports],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Generated report "${created.title}" (${created.format})`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Report ready", `${created.title} (${created.format})`);
    return created;
  };

  const addScheduledReport: AdPilotContextValue["addScheduledReport"] = (input) => {
    const created: ScheduledReport = {
      ...input,
      id: `sched-${Date.now()}`,
      status: "Active",
    };
    setState((prev) => ({
      ...prev,
      scheduledReports: [created, ...prev.scheduledReports],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Scheduled report "${created.name}" (${created.frequency}) for ${created.recipients}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Schedule created", `${created.name} will run ${created.frequency}.`);
    return created;
  };

  const toggleScheduledReportStatus = (id: string) => {
    const existing = state.scheduledReports.find((s) => s.id === id);
    const nextStatus: ScheduledReport["status"] =
      existing?.status === "Active" ? "Paused" : "Active";
    setState((prev) => ({
      ...prev,
      scheduledReports: prev.scheduledReports.map((s) =>
        s.id === id ? { ...s, status: nextStatus } : s
      ),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: getAuditActor(),
          event: `Set scheduled report ${existing?.name ?? id} status to ${nextStatus}`,
          ipAddress: getAuditIp(),
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Schedule ${nextStatus}`, `${existing?.name ?? id} is now ${nextStatus}.`);
  };

  const sendReportEmail = async (reportTitle: string, recipientEmail: string) => {
    setState((prev) => ({
      ...prev,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: getAuditTimestamp(),
          actor: getAuditActor(),
          event: `Emailed report "${reportTitle}" to ${recipientEmail}`,
          ipAddress: user?.uid ? `uid:${user.uid.slice(0, 8)}` : "local",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));

    if (isFirebaseConfigured() && user) {
      try {
        const idToken = await user.getIdToken();
        const resp = await fetch("/api/send-email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            to: recipientEmail,
            subject: `${selectedAgency} · ${reportTitle}`,
            text: `Hello,\n\nPlease find your performance report "${reportTitle}" prepared by ${selectedAgency} in AdPilot(e).\n\nView dashboard: ${window.location.origin}/reports`,
            category: "system",
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as { sent?: boolean };
        if (resp.ok && data.sent) {
          showToast("Report emailed to client", `Delivered "${reportTitle}" to ${recipientEmail}.`);
          return;
        }
      } catch {
        // Fall through to mailto composer
      }
    }

    if (typeof window !== "undefined") {
      const subject = encodeURIComponent(`${selectedAgency} · ${reportTitle}`);
      const body = encodeURIComponent(`Hi,\n\nAttached is the latest report: ${reportTitle}.\n`);
      window.location.href = `mailto:${encodeURIComponent(recipientEmail)}?subject=${subject}&body=${body}`;
    }
    showToast(
      "Opened email client draft",
      `Prepared mailto draft to ${recipientEmail} (configure RESEND_API_KEY on Cloud Functions for server send).`,
      "info"
    );
  };

  return (
    <AdPilotContext.Provider
      value={{
        ...state,
        selectedAgency,
        setSelectedAgency,
        updateWorkspacePreferences,
        updateNotificationPrefs,
        setSubscriptionPlan,
        selectedClientId,
        setSelectedClientId,
        selectedAccountId,
        setSelectedAccountId,
        dateRange,
        setDateRange,
        dateRangeSelection,
        setDateRangeSelection,
        syncingInsights,
        comparePrevPeriod,
        setComparePrevPeriod,
        theme,
        toggleTheme,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileMenuOpen,
        setMobileMenuOpen,
        commandOpen,
        setCommandOpen,
        toasts,
        showToast,
        dismissToast,
        resetDemoData,
        organizationQuota: effectiveQuota,
        tenantInvoices,
        filteredAccounts,
        filteredCampaigns,
        filteredAdSets,
        filteredAds,
        filteredMediaAssets,
        filteredLeads,
        dailyTrendPoints,
        prevPeriodSummary,
        unreadNotificationsCount,
        pendingApprovalsCount,
        addClient,
        updateClient,
        updateClientNotes,
        toggleClientHidden,
        deleteClient,
        syncAdAccount,
        syncAllAccounts,
        reconnectAdAccount,
        disconnectAdAccount,
        toggleAdAccountHidden,
        deleteAdAccount,
        connectMetaAccount,
        importMetaAdAccount,
        saveMetaConnection,
        clearMetaConnection,
        updateIntegrationSettings,
        addCampaign,
        updateCampaign,
        toggleCampaignStatus,
        duplicateCampaign,
        deleteCampaign,
        addAdSet,
        updateAdSet,
        toggleAdSetStatus,
        addAd,
        updateAd,
        toggleAdStatus,
        addMediaAsset,
        deleteMediaAsset,
        applyRecommendation,
        dismissRecommendation,
        refreshRecommendations,
        applyBudgetAllocation,
        toggleRuleStatus,
        runAutomationEvaluation,
        addAutomationRule,
        updateRuleNodes,
        approvePendingAction,
        rejectPendingAction,
        addLead,
        moveLeadStage,
        assignLead,
        addLeadNote,
        completeFollowUp,
        rescheduleFollowUp,
        addAiThread,
        deleteAiThread,
        deleteAiMessage,
        sendAiMessage,
        generateAiCampaignBlueprint,
        getActiveMetaCredentials,
        aiResponding,
        applyAiThreadRecommendation,
        applyDiagnosticFix,
        inviteTeamMember,
        updateTeamMemberRole,
        removeTeamMember,
        savePermissionMatrix,
        markNotificationRead,
        markAllNotificationsRead,
        addGeneratedReport,
        addScheduledReport,
        toggleScheduledReportStatus,
        sendReportEmail,
      }}
    >
      {children}
    </AdPilotContext.Provider>
  );
}

export function useAdPilot() {
  const ctx = useContext(AdPilotContext);
  if (!ctx) throw new Error("useAdPilot must be used within AdPilotProvider");
  return ctx;
}

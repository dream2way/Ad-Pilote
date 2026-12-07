"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseServices } from "@/lib/firebase/config";
import { useAuth } from "@/context/AuthContext";
import {
  buildConnectedAssets,
  clearMetaSessionToken,
  fetchAllMetaAccountData,
  getEnvMetaAppId,
  getMetaSessionPages,
  getMetaSessionToken,
  saveMetaSessionPages,
  saveMetaSessionToken,
  updateMetaObjectOnGraph,
  type DiscoveredMetaAccount,
  type DiscoveredMetaPage,
} from "@/lib/meta/client";
import { formatINR } from "@/lib/format";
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
  AIChatThread,
  AIRecommendation,
  AppNotification,
  AutomationExecutionLog,
  AutomationRule,
  Campaign,
  Client,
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

interface IntegrationSettings {
  autoSyncInsights: boolean;
  instantLeadWebhook: boolean;
  webhookUrl: string;
  metaAppId?: string;
}

interface PersistedState {
  selectedAgency?: string;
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
      instantLeadWebhook: true,
      webhookUrl: "",
      metaAppId: getEnvMetaAppId(),
    },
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

function getClientSnapshot(): PersistedState {
  if (!storageLoaded && typeof window !== "undefined") {
    storageLoaded = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<PersistedState>;
        clientState = { ...SERVER_SNAPSHOT, ...parsed };
      }
    } catch {
      // Ignore storage read errors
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
  selectedClientId: string;
  setSelectedClientId: (clientId: string) => void;
  selectedAccountId: string;
  setSelectedAccountId: (accountId: string) => void;
  dateRange: string;
  setDateRange: (range: string) => void;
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

  // Filtered views based on topbar client/account selectors
  filteredAccounts: MetaAdAccount[];
  filteredCampaigns: Campaign[];
  filteredAdSets: AdSet[];
  filteredAds: AdCreative[];
  filteredMediaAssets: MediaAsset[];
  filteredLeads: Lead[];
  unreadNotificationsCount: number;
  pendingApprovalsCount: number;

  // Mutations
  addClient: (client: Omit<Client, "id" | "activeSince" | "adAccountsCount" | "totalSpend" | "totalLeads" | "blendedCpl" | "roas" | "status">) => Client;
  updateClientNotes: (clientId: string, notes: string) => void;
  syncAdAccount: (accountId: string) => void;
  reconnectAdAccount: (accountId: string) => void;
  disconnectAdAccount: (accountId: string) => void;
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
  }) => Promise<void>;
  updateIntegrationSettings: (patch: Partial<IntegrationSettings>) => void;
  addCampaign: (campaign: Omit<Campaign, "id" | "spent" | "results" | "cpl" | "roas" | "frequency" | "cpm" | "cpc" | "ctr" | "impressions" | "reach" | "clicks">) => Campaign;
  updateCampaign: (id: string, patch: Partial<Campaign>) => void;
  toggleCampaignStatus: (id: string) => void;
  duplicateCampaign: (id: string) => Campaign | null;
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
  sendAiMessage: (threadId: string, prompt: string) => void;
  applyAiThreadRecommendation: (threadId: string, messageId: string) => void;
  applyDiagnosticFix: (campaignId: string, campaignName: string) => void;
  inviteTeamMember: (member: { name: string; email: string; role: TeamMember["role"]; assignedClients: string[] }) => TeamMember;
  updateTeamMemberRole: (id: string, role: TeamMember["role"], assignedClients?: string[]) => void;
  removeTeamMember: (id: string) => void;
  savePermissionMatrix: (rows: PermissionMatrixRow[]) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addGeneratedReport: (input: Omit<GeneratedReport, "id" | "generatedAt">) => GeneratedReport;
  addScheduledReport: (input: Omit<ScheduledReport, "id" | "status">) => ScheduledReport;
  toggleScheduledReportStatus: (id: string) => void;
  sendReportEmail: (reportTitle: string, recipientEmail: string) => void;
}

const AdPilotContext = createContext<AdPilotContextValue | null>(null);

export function AdPilotProvider({ children }: { children: React.ReactNode }) {
  const { user, firebaseConfigured } = useAuth();
  const state = useSyncExternalStore(subscribeState, getClientSnapshot, getServerSnapshot);
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const selectedAgency = state.selectedAgency ?? "AdPilot Workspace";
  const firestoreHydratedUidRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistToFirestore = useCallback(
    (uid: string, nextState: PersistedState) => {
      const services = getFirebaseServices();
      if (!services) return;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => {
        const cleanState = JSON.parse(JSON.stringify(nextState)) as PersistedState;
        void setDoc(
          doc(services.db, "workspaces", uid),
          {
            ownerUid: uid,
            selectedAgency: cleanState.selectedAgency ?? "AdPilot Workspace",
            state: cleanState,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {
          // Firestore offline/permission fallback remains cached in user-scoped localStorage
        });
      }, 250);
    },
    []
  );

  const setSelectedAgency = (agency: string) => {
    setState((prev) => ({
      ...prev,
      selectedAgency: agency,
    }));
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
        clientState = { ...getInitialPersistedState(), ...parsed };
      } else {
        clientState = getInitialPersistedState();
      }
    } catch {
      clientState = getInitialPersistedState();
    }
    stateListeners.forEach((l) => l());

    const services = getFirebaseServices();
    if (!services) return;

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
            const merged: PersistedState = {
              ...getInitialPersistedState(),
              ...data.state,
              selectedAgency: data.state.selectedAgency ?? data.selectedAgency ?? "AdPilot Workspace",
            };
            clientState = merged;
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
      } catch {
        // Keep local cache active if Firestore is temporarily unreachable
        firestoreHydratedUidRef.current = user.uid;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, firebaseConfigured]);

  const setState = (updater: (prev: PersistedState) => PersistedState) => {
    const next = updater(getClientSnapshot());
    clientState = next;
    try {
      window.localStorage.setItem(getStorageKey(user?.uid), JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    stateListeners.forEach((l) => l());
    if (user && firestoreHydratedUidRef.current === user.uid) {
      persistToFirestore(user.uid, next);
    }
  };

  const [selectedClientId, setSelectedClientId] = useState("all");
  const [selectedAccountId, setSelectedAccountId] = useState("all");
  const [dateRange, setDateRange] = useState("Last 30 Days (Nov 2 – Dec 1)");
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
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    stateListeners.forEach((l) => l());
    setSelectedClientId("all");
    setSelectedAccountId("all");
    showToast("Workspace reset", "All local workspace records were cleared.");
  };

  const filteredAccounts = useMemo(() => {
    return state.adAccounts.filter((acc) => {
      if (selectedClientId !== "all" && acc.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && acc.id !== selectedAccountId) return false;
      return true;
    });
  }, [state.adAccounts, selectedClientId, selectedAccountId]);

  const filteredCampaigns = useMemo(() => {
    return state.campaigns.filter((c) => {
      if (selectedClientId !== "all" && c.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && c.adAccountId !== selectedAccountId) return false;
      return true;
    });
  }, [state.campaigns, selectedClientId, selectedAccountId]);

  const filteredAdSets = useMemo(() => {
    const allowedCampaignIds = new Set(filteredCampaigns.map((c) => c.id));
    return state.adSets.filter((a) => {
      if (selectedClientId !== "all" && a.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && !allowedCampaignIds.has(a.campaignId)) return false;
      return true;
    });
  }, [state.adSets, filteredCampaigns, selectedClientId, selectedAccountId]);

  const filteredAds = useMemo(() => {
    const allowedCampaignIds = new Set(filteredCampaigns.map((c) => c.id));
    return state.ads.filter((ad) => {
      if (selectedClientId !== "all" && ad.clientId !== selectedClientId) return false;
      if (selectedAccountId !== "all" && !allowedCampaignIds.has(ad.campaignId)) return false;
      return true;
    });
  }, [state.ads, filteredCampaigns, selectedClientId, selectedAccountId]);

  const filteredMediaAssets = useMemo(() => {
    return state.mediaAssets.filter((asset) => {
      if (selectedClientId !== "all" && asset.clientId !== selectedClientId) return false;
      return true;
    });
  }, [state.mediaAssets, selectedClientId]);

  const filteredLeads = useMemo(() => {
    return state.leads.filter((lead) => {
      if (selectedClientId !== "all" && lead.clientId !== selectedClientId) return false;
      return true;
    });
  }, [state.leads, selectedClientId]);

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const pendingApprovalsCount = useMemo(
    () => state.pendingApprovals.filter((a) => a.status === "Pending").length,
    [state.pendingApprovals]
  );

  const addClient: AdPilotContextValue["addClient"] = (input) => {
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
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Created isolated client workspace: ${created.name}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Client workspace created", `${created.name} is ready for Meta ad account mapping.`);
    return created;
  };

  const updateClientNotes = (clientId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === clientId ? { ...c, notes } : c)),
    }));
    showToast("Workspace notes updated");
  };

  const syncAdAccount = (accountId: string) => {
    const existingAccount = state.adAccounts.find((a) => a.id === accountId);
    const sessionToken = getMetaSessionToken(user?.uid);
    const sessionPages = getMetaSessionPages(user?.uid);

    const markAuthExpired = (message: string) => {
      clearMetaSessionToken(user?.uid);
      setState((prev) => ({
        ...prev,
        adAccounts: prev.adAccounts.map((acc) =>
          acc.id === accountId ? { ...acc, permissionStatus: "Auth Expired" } : acc
        ),
      }));
      showToast("Meta sync requires reconnect", message, "warning");
    };

    if (sessionToken && existingAccount) {
      void (async () => {
        try {
          const synced = await fetchAllMetaAccountData(
            accountId,
            existingAccount.clientId,
            existingAccount.clientName,
            sessionPages,
            sessionToken
          );
          const totalSpend = synced.campaigns.reduce((sum, c) => sum + c.spent, 0);
          const totalLeads = synced.campaigns.reduce((sum, c) => sum + c.results, 0);
          setState((prev) => ({
            ...prev,
            adAccounts: prev.adAccounts.map((acc) =>
              acc.id === accountId
                ? {
                    ...acc,
                    lastSync: "Just now",
                    permissionStatus: "Healthy",
                    spend30d: totalSpend > 0 ? totalSpend : acc.spend30d,
                    activeCampaigns: synced.campaigns.filter((c) => c.status === "Active").length,
                  }
                : acc
            ),
            campaigns: mergeById(synced.campaigns, prev.campaigns),
            adSets: mergeById(synced.adSets, prev.adSets),
            ads: mergeById(synced.ads, prev.ads),
            mediaAssets: mergeById(synced.mediaAssets, prev.mediaAssets),
            leads: mergeById(synced.leads, prev.leads),
            clients: prev.clients.map((c) =>
              c.id === existingAccount.clientId
                ? {
                    ...c,
                    totalSpend: totalSpend > 0 ? totalSpend : c.totalSpend,
                    totalLeads: totalLeads > 0 ? totalLeads : c.totalLeads,
                    blendedCpl:
                      totalLeads > 0 && totalSpend > 0
                        ? Math.round(totalSpend / totalLeads)
                        : c.blendedCpl,
                  }
                : c
            ),
            securityLogs: [
              {
                id: `sec-${Date.now()}`,
                timestamp: "Just now",
                actor: "Workspace User",
                event: `Synced ${synced.campaigns.length} campaigns, ${synced.adSets.length} ad sets, ${synced.ads.length} ads, ${synced.mediaAssets.length} media, ${synced.leads.length} leads for ${accountId}`,
                ipAddress: "—",
                severity: "Info",
              },
              ...prev.securityLogs,
            ],
          }));
          showToast(
            "Full Meta Sync Complete",
            `${synced.campaigns.length} campaigns · ${synced.adSets.length} ad sets · ${synced.ads.length} ads · ${synced.mediaAssets.length} media · ${synced.leads.length} leads.`
          );
        } catch (err) {
          markAuthExpired(
            err instanceof Error ? err.message : "Reconnect via Integrations to refresh token."
          );
        }
      })();
      return;
    }

    if (existingAccount && !INITIAL_AD_ACCOUNTS.some((a) => a.id === accountId)) {
      markAuthExpired(
        "No active Meta token in this browser session. Click Reconnect to refresh it."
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
          actor: "Workspace User",
          event: `Manual insights sync triggered for ${accountId}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Meta Ad Account synced", `Updated sync timestamp for ${accountId}.`);
  };

  const reconnectAdAccount = (accountId: string) => {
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
          actor: "Workspace User",
          event: `Re-authorized Meta OAuth permissions for ${accountId}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Disconnected Meta OAuth token for ${accountId}`,
          ipAddress: "—",
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Ad Account disconnected", `OAuth token revoked for ${accountId}.`, "warning");
  };

  const connectMetaAccount: AdPilotContextValue["connectMetaAccount"] = ({
    businessPortfolio,
    facebookPage,
    instagramHandle,
    adAccountLabel,
    clientId,
  }) => {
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
          actor: "Workspace User",
          event: `Authorized Meta Ad Account ${newAccount.name} (${newId}) for ${resolvedClientName}`,
          ipAddress: "—",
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

  const importMetaAdAccount: AdPilotContextValue["importMetaAdAccount"] = async ({
    account,
    pages,
    clientId,
    accessToken,
  }) => {
    if (accessToken) {
      saveMetaSessionToken(accessToken, user?.uid);
      saveMetaSessionPages(pages, user?.uid);
    }

    const matchedClient = state.clients.find((c) => c.id === clientId) ?? state.clients[0];
    const resolvedClientId = matchedClient?.id ?? (clientId || "default");
    const resolvedClientName = matchedClient?.name ?? "Default Workspace";

    let synced = {
      campaigns: [] as Campaign[],
      adSets: [] as AdSet[],
      ads: [] as AdCreative[],
      mediaAssets: [] as MediaAsset[],
      leads: [] as Lead[],
    };

    if (accessToken) {
      try {
        synced = await fetchAllMetaAccountData(
          account.id,
          resolvedClientId,
          resolvedClientName,
          pages,
          accessToken
        );
      } catch {
        // Still connect the ad account even if Graph sub-collections are empty/restricted
      }
    }

    const totalSpend =
      synced.campaigns.length > 0
        ? synced.campaigns.reduce((sum, c) => sum + c.spent, 0)
        : account.spend30d;
    const totalResults = synced.campaigns.reduce((sum, c) => sum + c.results, 0);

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
      monthlySpendCap: account.monthlySpendCap,
      spend30d: totalSpend,
      activeCampaigns: synced.campaigns.filter((c) => c.status === "Active").length,
      assets: buildConnectedAssets(pages),
    };

    setState((prev) => {
      const exists = prev.adAccounts.some((a) => a.id === newAccount.id);
      const nextAccounts = exists
        ? prev.adAccounts.map((a) => (a.id === newAccount.id ? newAccount : a))
        : [newAccount, ...prev.adAccounts];

      return {
        ...prev,
        adAccounts: nextAccounts,
        campaigns: mergeById(synced.campaigns, prev.campaigns),
        adSets: mergeById(synced.adSets, prev.adSets),
        ads: mergeById(synced.ads, prev.ads),
        mediaAssets: mergeById(synced.mediaAssets, prev.mediaAssets),
        leads: mergeById(synced.leads, prev.leads),
        clients: prev.clients.map((c) =>
          c.id === resolvedClientId
            ? {
                ...c,
                adAccountsCount: exists ? c.adAccountsCount : c.adAccountsCount + 1,
                totalSpend: totalSpend > 0 ? totalSpend : c.totalSpend,
                totalLeads: totalResults > 0 ? totalResults : c.totalLeads,
                blendedCpl:
                  totalResults > 0 && totalSpend > 0
                    ? Math.round(totalSpend / totalResults)
                    : c.blendedCpl,
              }
            : c
        ),
        securityLogs: [
          {
            id: `sec-${Date.now()}`,
            timestamp: "Just now",
            actor: "Workspace User",
            event: `Connected Meta Ad Account ${newAccount.name} (${newAccount.id}): ${synced.campaigns.length} campaigns, ${synced.adSets.length} ad sets, ${synced.ads.length} ads, ${synced.mediaAssets.length} media, ${synced.leads.length} leads`,
            ipAddress: "—",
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
    const token = getMetaSessionToken(user?.uid);
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(
        id,
        { status: patch.status, dailyBudgetMajor: patch.dailyBudget },
        token
      ).catch((err) => {
        showToast(
          "Meta Ads update warning",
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
          actor: "Workspace User",
          event: `Updated campaign ${patch.name ?? existing?.name ?? id} (${id})`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Campaign updated", "Changes saved.");
  };

  const toggleCampaignStatus = (id: string) => {
    const existing = state.campaigns.find((c) => c.id === id);
    const nextStatus: Campaign["status"] = existing?.status === "Active" ? "Paused" : "Active";
    const token = getMetaSessionToken(user?.uid);
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(id, { status: nextStatus }, token).catch((err) => {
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
          actor: "Workspace User",
          event: `Set campaign ${existing?.name ?? id} (${id}) status to ${nextStatus}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Duplicated campaign ${source.name} as ${copy.id} (Draft)`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Campaign duplicated", `Created draft "${copy.name}".`);
    return copy;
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
          actor: "Workspace User",
          event: `Created ad set ${created.name} under ${created.campaignName}`,
          ipAddress: "—",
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
    const token = getMetaSessionToken(user?.uid);
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(
        id,
        { status: patch.status, dailyBudgetMajor: patch.dailyBudget },
        token
      ).catch((err) => {
        showToast(
          "Meta Ad Set update warning",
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
          actor: "Workspace User",
          event: `Updated ad set ${patch.name ?? existing?.name ?? id}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Ad Set updated", "Targeting and budget changes saved.");
  };

  const toggleAdSetStatus = (id: string) => {
    const existing = state.adSets.find((s) => s.id === id);
    const nextStatus: AdSet["status"] = existing?.status === "Active" ? "Paused" : "Active";
    const token = getMetaSessionToken(user?.uid);
    if (token && /^\d+$/.test(id)) {
      void updateMetaObjectOnGraph(id, { status: nextStatus }, token).catch((err) => {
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
          actor: "Workspace User",
          event: `Set ad set ${existing?.name ?? id} status to ${nextStatus}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Ad Set ${nextStatus}`, `${existing?.name ?? id} is now ${nextStatus}.`);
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
          actor: "Workspace User",
          event: `Created advertisement ${created.name} for ${created.clientName}`,
          ipAddress: "—",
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
    setState((prev) => ({
      ...prev,
      ads: prev.ads.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Updated creative copy for ${patch.name ?? existing?.name ?? id}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Advertisement updated", "Creative copy and identity saved.");
  };

  const toggleAdStatus = (id: string) => {
    const existing = state.ads.find((a) => a.id === id);
    const nextStatus: AdCreative["status"] = existing?.status === "Active" ? "Paused" : "Active";
    setState((prev) => ({
      ...prev,
      ads: prev.ads.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)),
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Set advertisement ${existing?.name ?? id} status to ${nextStatus}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Advertisement ${nextStatus}`, `${existing?.name ?? id} is now ${nextStatus}.`);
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
          actor: "Workspace User",
          event: `Uploaded creative asset ${created.filename} (${created.type}) for ${created.clientName}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Deleted media asset ${existing.filename} from ${existing.clientName}`,
          ipAddress: "—",
          severity: "Warning",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Asset deleted", `${existing.filename} removed from Media Library.`);
  };

  const applyRecommendation = (id: string) => {
    const rec = state.recommendations.find((r) => r.id === id);
    setState((prev) => ({
      ...prev,
      recommendations: prev.recommendations.map((r) =>
        r.id === id ? { ...r, status: "Applied" } : r
      ),
      campaigns: prev.campaigns.map((c) => {
        if (rec?.campaignId === "cmp_90124" && c.id === "cmp_90124") {
          return { ...c, dailyBudget: 6325 };
        }
        return c;
      }),
      appliedDiagnosticIds:
        rec?.campaignId === "cmp_90188" && !prev.appliedDiagnosticIds.includes("cmp_90188")
          ? [...prev.appliedDiagnosticIds, "cmp_90188"]
          : prev.appliedDiagnosticIds,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Applied AI recommendation: ${rec?.title ?? id}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("AI recommendation applied", rec?.title || "Optimization queued.");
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
          actor: "Workspace User",
          event: `Dismissed AI recommendation: ${rec?.title ?? id}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Recommendation dismissed", undefined, "info");
  };

  const refreshRecommendations = () => {
    setState((prev) => ({
      ...prev,
      recommendations: prev.recommendations.map((r) =>
        r.status === "Dismissed" ? { ...r, status: "Pending" } : r
      ),
    }));
    showToast("AI Scan complete", `Scanned ${state.adAccounts.length} connected Meta account(s).`);
  };

  const applyBudgetAllocation = (monthlyBudget: number, priority: string) => {
    setState((prev) => ({
      ...prev,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Applied AI Budget Planner split (${formatINR(monthlyBudget)}/mo · ${priority})`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      "Budget allocation applied",
      `Simulated ${formatINR(monthlyBudget)}/mo split (${priority}).`
    );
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
          actor: "Workspace User",
          event: `Set automation rule ${existing?.name ?? id} status to ${nextStatus}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Created automation workflow ${created.name} (${created.safetyMode})`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Saved & enabled workflow nodes for ${existing?.name ?? id}`,
          ipAddress: "—",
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
        campaigns: prev.campaigns.map((c) =>
          item.id === "app-1" && c.id === "cmp_90188" ? { ...c, dailyBudget: 3825 } : c
        ),
        automationRules: prev.automationRules.map((r) =>
          r.id === item.ruleId ? { ...r, executions: r.executions + 1 } : r
        ),
        executionLogs: updatedLogs,
        securityLogs: [
          {
            id: `sec-${Date.now()}`,
            timestamp: "Just now",
            actor: "Workspace User",
            event: `Approved automation action "${item.proposedAction}" for ${item.campaignName}`,
            ipAddress: "—",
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
            actor: "Workspace User",
            event: `Rejected automation action "${item.proposedAction}" for ${item.campaignName}`,
            ipAddress: "—",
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
          actor: "Workspace User",
          event: `Added lead ${created.name} for ${resolvedClientName}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Moved lead ${existing?.name ?? leadId} to stage ${stage}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Assigned lead ${existing?.name ?? leadId} to ${assignee}`,
          ipAddress: "—",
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
          timestamp: "Just now",
          content:
            "Hello! I'm **AdPilot AI**. Connect a Meta ad account or create campaigns to analyze spend, CPL, and creative performance.",
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      aiThreads: [thread, ...prev.aiThreads],
    }));
    return thread;
  };

  const sendAiMessage = (threadId: string, prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    const scopeCampaigns = filteredCampaigns.length > 0 ? filteredCampaigns : state.campaigns;
    const activeAccountsCount = filteredAccounts.filter(
      (a) => a.permissionStatus !== "Auth Expired"
    ).length;
    const topRoasCampaign = [...scopeCampaigns].sort((a, b) => b.roas - a.roas)[0];
    const highestCplCampaign = [...scopeCampaigns]
      .filter((c) => c.cpl > 0)
      .sort((a, b) => b.cpl - a.cpl)[0];
    const topAd = [...state.ads].sort((a, b) => b.ctr - a.ctr)[0];
    const totalScopeSpend = scopeCampaigns.reduce((sum, c) => sum + c.spent, 0);

    let replyText =
      scopeCampaigns.length === 0
        ? "No campaigns or Meta ad accounts are active yet. Connect a Meta ad account or create your first campaign to analyze performance."
        : `Across ${activeAccountsCount} connected Meta account(s) (${formatINR(totalScopeSpend)} total spend), **${topRoasCampaign.name}** (${topRoasCampaign.clientName}) has **${topRoasCampaign.roas.toFixed(1)}x ROAS** and **${formatINR(topRoasCampaign.cpl)} CPL**.`;
    let rec: AIChatThread["messages"][number]["recommendation"] | undefined =
      scopeCampaigns.length > 0
        ? {
            estimateText:
              "Review placement & budget allocation across your active campaigns.",
            actionLabel: "Apply Recommendation",
            applied: false,
          }
        : undefined;

    if (topRoasCampaign && (lower.includes("best") || lower.includes("top"))) {
      replyText = `**${topRoasCampaign.name}** (${topRoasCampaign.clientName}) is your top campaign with **${topRoasCampaign.roas.toFixed(1)}x ROAS**, **${topRoasCampaign.results} ${topRoasCampaign.resultsUnit.toLowerCase()}**, and **${formatINR(topRoasCampaign.cpl)} CPL**.${topAd ? ` Top creative: **${topAd.name}** at **${topAd.ctr.toFixed(2)}% CTR**.` : ""}`;
      rec = {
        estimateText: `Consider scaling ${topRoasCampaign.name} daily budget (+15% to ${formatINR(Math.round(topRoasCampaign.dailyBudget * 1.15))}/day).`,
        actionLabel: "Apply Recommendation",
        applied: false,
      };
    } else if (highestCplCampaign && (lower.includes("cpl") || lower.includes("highest"))) {
      replyText = `**${highestCplCampaign.name}** (${highestCplCampaign.clientName}) currently has the highest CPL at **${formatINR(highestCplCampaign.cpl)}** (frequency **${highestCplCampaign.frequency.toFixed(1)}**).`;
    } else if (lower.includes("wasted") || lower.includes("waste")) {
      replyText =
        scopeCampaigns.length === 0
          ? "No spend data is available yet to audit wasted ad spend."
          : `Audited ${scopeCampaigns.length} active campaign(s) totaling ${formatINR(totalScopeSpend)} in spend. Review high-frequency or low-CTR ad sets in Analytics for optimization.`;
    }

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: "user" as const,
      timestamp: "Just now",
      content: trimmed,
    };
    const aiMsg = {
      id: `a-${Date.now() + 1}`,
      sender: "assistant" as const,
      timestamp: "Just now",
      content: replyText,
      recommendation: rec,
    };

    setState((prev) => ({
      ...prev,
      aiThreads: prev.aiThreads.map((t) =>
        t.id === threadId
          ? {
              ...t,
              title: t.messages.length <= 1 ? trimmed.slice(0, 28) : t.title,
              messages: [...t.messages, userMsg, aiMsg],
            }
          : t
      ),
    }));
  };

  const applyAiThreadRecommendation = (threadId: string, messageId: string) => {
    const thread = state.aiThreads.find((t) => t.id === threadId);
    setState((prev) => ({
      ...prev,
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
          actor: "Workspace User",
          event: `Applied AdPilot AI recommendation from thread "${thread?.title ?? threadId}"`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("AI Recommendation applied", "Simulated budget & placement optimization saved.");
  };

  const applyDiagnosticFix = (campaignId: string, campaignName: string) => {
    if (state.appliedDiagnosticIds.includes(campaignId)) return;
    setState((prev) => ({
      ...prev,
      appliedDiagnosticIds: [...prev.appliedDiagnosticIds, campaignId],
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Applied AI diagnostic optimization for ${campaignName}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(
      "Optimization queued",
      `Applied IG Reels placement shift for ${campaignName}.`
    );
  };

  const inviteTeamMember: AdPilotContextValue["inviteTeamMember"] = ({
    name,
    email,
    role,
    assignedClients,
  }) => {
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
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Invited ${name} (${email}) as ${role}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Team invite sent", `${name} invited as ${role}.`);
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
          actor: "Workspace User",
          event: `Changed role for ${existing?.name ?? id} to ${role}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Removed team member ${existing.name} (${existing.email})`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: "Updated Role & Permission Matrix capability flags",
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Generated report "${created.title}" (${created.format})`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Scheduled report "${created.name}" (${created.frequency}) for ${created.recipients}`,
          ipAddress: "—",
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
          actor: "Workspace User",
          event: `Set scheduled report ${existing?.name ?? id} status to ${nextStatus}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast(`Schedule ${nextStatus}`, `${existing?.name ?? id} is now ${nextStatus}.`);
  };

  const sendReportEmail = (reportTitle: string, recipientEmail: string) => {
    setState((prev) => ({
      ...prev,
      securityLogs: [
        {
          id: `sec-${Date.now()}`,
          timestamp: "Just now",
          actor: "Workspace User",
          event: `Emailed report "${reportTitle}" to ${recipientEmail}`,
          ipAddress: "—",
          severity: "Info",
        },
        ...prev.securityLogs,
      ],
    }));
    showToast("Report emailed to client", `Sent "${reportTitle}" to ${recipientEmail}.`);
  };

  return (
    <AdPilotContext.Provider
      value={{
        ...state,
        selectedAgency,
        setSelectedAgency,
        selectedClientId,
        setSelectedClientId,
        selectedAccountId,
        setSelectedAccountId,
        dateRange,
        setDateRange,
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
        filteredAccounts,
        filteredCampaigns,
        filteredAdSets,
        filteredAds,
        filteredMediaAssets,
        filteredLeads,
        unreadNotificationsCount,
        pendingApprovalsCount,
        addClient,
        updateClientNotes,
        syncAdAccount,
        reconnectAdAccount,
        disconnectAdAccount,
        connectMetaAccount,
        importMetaAdAccount,
        updateIntegrationSettings,
        addCampaign,
        updateCampaign,
        toggleCampaignStatus,
        duplicateCampaign,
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
        sendAiMessage,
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

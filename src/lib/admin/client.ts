import { getFirebaseServices, isFirebaseConfigured } from "@/lib/firebase/config";
import { getLocalAiAuditRuns, getLocalMetaTelemetry } from "@/lib/telemetry/client";

export type PlatformUserRole = "Org Owner" | "Agency Manager" | "Analyst" | "Client User";
export type PlatformUserStatus = "Active" | "Suspended";
export type SubscriptionTier = "Starter Tier" | "Pro Tier" | "Agency Suite";
export type SubscriptionStatus = "Active" | "Trialing" | "Past Due" | "Suspended" | "Canceled";

export interface PlatformUserRecord {
  id: string;
  uid: string;
  name: string;
  email: string;
  organization: string;
  role: PlatformUserRole;
  status: PlatformUserStatus;
  isPlatformAdmin: boolean;
  provider?: string;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface TenantOrganizationRecord {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  name: string;
  plan: SubscriptionTier;
  planId: "free" | "pro" | "agency";
  status: SubscriptionStatus;
  clientsCount: number;
  metaAccountsCount: number;
  usersCount: number;
  campaignsCount: number;
  leadsCount: number;
  aiThreadsCount: number;
  seatLimit: number;
  metaAccountLimit: number;
  clientLimit?: number;
  renewalDate: string;
  billingProvider: "Manual" | "Stripe" | "Razorpay";
  externalSubId?: string;
  clientsSummary: Array<{
    id: string;
    name: string;
    status: string;
    totalSpend: number;
    totalLeads: number;
  }>;
  metaAccountsSummary: Array<{
    id: string;
    name: string;
    permissionStatus: string;
    spend30d: number;
  }>;
  teamMembersSummary?: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
  }>;
  campaignsSummary?: Array<{
    id: string;
    name: string;
    status: string;
    spent: number;
    results: number;
  }>;
  updatedAt?: string;
}

export interface ArchivedWorkspaceSummary {
  uid: string;
  name: string;
  updatedAt?: string;
}

export interface WorkspaceInspectorPayload {
  uid: string;
  archivedFromAdmin: boolean;
  selectedAgency: string;
  subscriptionPlan: string;
  updatedAt?: string;
  counts: {
    clients: number;
    adAccounts: number;
    campaigns: number;
    leads: number;
    teamMembers: number;
    automationRules: number;
    aiThreads: number;
  };
  automationRules: Array<{
    id?: string;
    name?: string;
    status?: string;
    safetyMode?: string;
    executions?: number;
  }>;
  recentSecurityLogs: Array<{
    id?: string;
    timestamp?: string;
    actor?: string;
    event?: string;
    severity?: string;
  }>;
}

export interface TenantSubscriptionRecord {
  id: string;
  ownerUid: string;
  organization: string;
  ownerEmail: string;
  tier: SubscriptionTier;
  planId: "free" | "pro" | "agency";
  renewalDate: string;
  status: "Active" | "Trialing" | "Past Due";
  billingProvider: "Manual" | "Stripe" | "Razorpay";
  externalSubId?: string;
}

export interface PlatformInvoiceRecord {
  id: string;
  invoiceNumber: string;
  organizationId: string;
  organizationName: string;
  tier: string;
  amountInr: number;
  status: string;
  provider: string;
  billingDate: string;
}

export interface PlatformDailyActivityPoint {
  isoDate: string;
  date: string;
  apiCalls: number;
  aiQueries: number;
  errors: number;
}

export interface PlatformOverviewMetrics {
  totalOrganizations: number;
  activeUsers: number;
  totalUsers: number;
  connectedMetaAccounts: number;
  apiSuccessRate: number | null;
  apiCalls24h: number;
  aiQueries30d: number;
  aiThreadsTotal: number;
  activeSubscriptions: number;
  recentLogsCount: number;
  connectedBackend: boolean;
  dailySeries?: PlatformDailyActivityPoint[];
  recentLogs?: PlatformLogRecord[];
}

export interface PlatformAiConfig {
  maxQueriesPerUserPerDay: number;
  tierDailyLimits?: {
    free: number;
    pro: number;
    agency: number;
  };
  maxTokensPerRequest: number;
  guardrailsEnabled: boolean;
  campaignBuilderEnabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AiUsageTenantRow {
  uid: string;
  email: string;
  organization: string;
  chatQueries: number;
  blueprints: number;
  audits: number;
  totalTokens: number;
  estimatedCostUsd: number;
  avgLatencyMs: number | null;
  blocks: number;
  lastActive: string;
}

export interface AiUsageEventRow {
  id: string;
  uid?: string;
  email?: string;
  mode?: string;
  model?: string;
  totalTokens?: number;
  estimatedCostUsd?: number;
  latencyMs?: number;
  status?: string;
  blockedReason?: string | null;
  timestampIso?: string;
}

export interface AiUsageResponse {
  queries30d: number;
  automatedAudits30d: number;
  avgLatencyMs: number | null;
  guardrailBlocks30d: number;
  totalTokens30d: number;
  estimatedCostUsd30d: number;
  config: PlatformAiConfig;
  perTenant: AiUsageTenantRow[];
  recentEvents: AiUsageEventRow[];
}

export interface MetaApiEndpointSummary {
  endpoint: string;
  calls: number;
  avgLatencyMs: number;
  errorRatePct: number;
  lastStatus: number;
  lastCalledAt: string;
}

export interface MetaApiCallRecord {
  id: string;
  uid?: string;
  email?: string;
  endpoint?: string;
  method?: string;
  statusCode?: number;
  latencyMs?: number;
  isError?: boolean;
  errorMessage?: string | null;
  appUsagePct?: number | null;
  timestampIso?: string;
}

export interface ApiUsageResponse {
  calls24h: number;
  avgLatencyMs: number | null;
  rateLimitHeadroomPct: number | null;
  errorRatePct: number;
  byEndpoint: MetaApiEndpointSummary[];
  recentCalls: MetaApiCallRecord[];
  availableTenants?: Array<{ uid: string; label: string }>;
}

export interface CoreServiceHealthRecord {
  id: string;
  service: string;
  region: string;
  latencyMs: number;
  queueDepth: string;
  status: "Healthy" | "Degraded";
}

export interface PlatformLogRecord {
  id: string;
  timestamp: string;
  actor: string;
  organization: string;
  event: string;
  category: string;
  severity: "Info" | "Warning" | "Critical";
}

interface LocalAdminStore {
  users: PlatformUserRecord[];
  organizations: TenantOrganizationRecord[];
  invoices: PlatformInvoiceRecord[];
  logs: PlatformLogRecord[];
  aiConfig: PlatformAiConfig;
}

const LOCAL_ADMIN_STORAGE_KEY = "adpilote_admin_local_v1";

function getDefaultLocalStore(): LocalAdminStore {
  return {
    users: [],
    organizations: [],
    invoices: [],
    logs: [],
    aiConfig: {
      maxQueriesPerUserPerDay: 200,
      tierDailyLimits: { free: 25, pro: 200, agency: 1000 },
      maxTokensPerRequest: 4096,
      guardrailsEnabled: true,
      campaignBuilderEnabled: true,
    },
  };
}

function readLocalStore(): LocalAdminStore {
  if (typeof window === "undefined") return getDefaultLocalStore();
  try {
    const raw = window.localStorage.getItem(LOCAL_ADMIN_STORAGE_KEY);
    if (!raw) return getDefaultLocalStore();
    return { ...getDefaultLocalStore(), ...(JSON.parse(raw) as Partial<LocalAdminStore>) };
  } catch {
    return getDefaultLocalStore();
  }
}

function writeLocalStore(store: LocalAdminStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_ADMIN_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

function appendLocalLog(
  store: LocalAdminStore,
  actor: string,
  organization: string,
  event: string,
  category: string,
  severity: PlatformLogRecord["severity"] = "Info"
): void {
  store.logs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    organization,
    event,
    category,
    severity,
  });
  store.logs = store.logs.slice(0, 200);
}

function tierToPlanIdClient(tier: SubscriptionTier): "free" | "pro" | "agency" {
  if (tier === "Starter Tier") return "free";
  if (tier === "Pro Tier") return "pro";
  return "agency";
}

function canUseCloudAdminApi(): boolean {
  if (!isFirebaseConfigured()) return false;
  const services = getFirebaseServices();
  return Boolean(services?.auth.currentUser);
}

async function callAdminApi<T>(
  method: "GET" | "POST",
  action: string,
  bodyOrQuery?: Record<string, unknown>
): Promise<T> {
  const services = getFirebaseServices();
  const user = services?.auth.currentUser;
  if (!user) {
    throw new Error("Sign in as a platform administrator to access live backend endpoints.");
  }
  const idToken = await user.getIdToken();
  const base = process.env.NEXT_PUBLIC_ADMIN_API_URL?.trim() || "/api/admin";
  let url = base;
  if (method === "GET") {
    const params = new URLSearchParams({ action });
    if (bodyOrQuery) {
      for (const [k, v] of Object.entries(bodyOrQuery)) {
        if (v !== undefined && v !== null && String(v).trim() !== "") {
          params.set(k, String(v));
        }
      }
    }
    url = `${base}?${params.toString()}`;
  }

  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    ...(method === "POST" ? { body: JSON.stringify({ action, ...(bodyOrQuery ?? {}) }) } : {}),
  });

  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `Admin API request failed (${res.status})`);
  }
  return json;
}

export async function fetchPlatformOverview(localFallback: {
  clientsCount: number;
  usersCount: number;
  adAccountsCount: number;
  aiThreadsCount: number;
}): Promise<PlatformOverviewMetrics> {
  if (canUseCloudAdminApi()) {
    const res = await callAdminApi<Omit<PlatformOverviewMetrics, "connectedBackend">>("GET", "overview");
    return { ...res, connectedBackend: true };
  }

  const store = readLocalStore();
  const metaCalls = getLocalMetaTelemetry();
  const errors = metaCalls.filter((c) => c.isError).length;
  const apiSuccessRate =
    metaCalls.length > 0
      ? Math.round(((metaCalls.length - errors) / metaCalls.length) * 1000) / 10
      : null;

  return {
    totalOrganizations: store.organizations.length || localFallback.clientsCount,
    activeUsers:
      store.users.length > 0
        ? store.users.filter((u) => u.status === "Active").length
        : localFallback.usersCount,
    totalUsers: store.users.length || localFallback.usersCount,
    connectedMetaAccounts:
      store.organizations.length > 0
        ? store.organizations.reduce((s, o) => s + o.metaAccountsCount, 0)
        : localFallback.adAccountsCount,
    apiSuccessRate,
    apiCalls24h: metaCalls.length,
    aiQueries30d: 0,
    aiThreadsTotal: localFallback.aiThreadsCount,
    activeSubscriptions: store.organizations.filter(
      (o) => o.status === "Active" || o.status === "Trialing"
    ).length,
    recentLogsCount: store.logs.length,
    connectedBackend: false,
    dailySeries: [],
    recentLogs: store.logs.slice(0, 8),
  };
}

export async function fetchPlatformUsers(): Promise<PlatformUserRecord[]> {
  if (canUseCloudAdminApi()) {
    const res = await callAdminApi<{ users: PlatformUserRecord[] }>("GET", "users");
    return res.users ?? [];
  }
  return readLocalStore().users;
}

export async function createPlatformUser(input: {
  name: string;
  email: string;
  organization: string;
  role: PlatformUserRole;
  password?: string;
  isPlatformAdmin?: boolean;
}): Promise<{ user: PlatformUserRecord; inviteLink?: string }> {
  if (canUseCloudAdminApi()) {
    return callAdminApi<{ user: PlatformUserRecord; inviteLink?: string }>(
      "POST",
      "create_user",
      input
    );
  }
  const store = readLocalStore();
  const created: PlatformUserRecord = {
    id: `usr-${Date.now()}`,
    uid: `usr-${Date.now()}`,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    organization: input.organization.trim() || "AdPilot Workspace",
    role: input.role,
    status: "Active",
    isPlatformAdmin: Boolean(input.isPlatformAdmin),
    provider: "local",
    createdAt: new Date().toISOString(),
  };
  store.users.unshift(created);
  appendLocalLog(
    store,
    "Local Admin",
    created.organization,
    `Created user ${created.name} (${created.email}) as ${created.role}`,
    "admin",
    created.isPlatformAdmin ? "Warning" : "Info"
  );
  writeLocalStore(store);
  return { user: created };
}

export async function updatePlatformUser(input: {
  uid: string;
  role?: PlatformUserRole;
  organization?: string;
  status?: PlatformUserStatus;
  isPlatformAdmin?: boolean;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "update_user", input);
    return;
  }
  const store = readLocalStore();
  store.users = store.users.map((u) =>
    u.uid === input.uid || u.id === input.uid
      ? {
          ...u,
          ...(input.role ? { role: input.role } : {}),
          ...(input.organization ? { organization: input.organization } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(typeof input.isPlatformAdmin === "boolean"
            ? { isPlatformAdmin: input.isPlatformAdmin }
            : {}),
        }
      : u
  );
  appendLocalLog(
    store,
    "Local Admin",
    input.organization || "Platform",
    `Updated user ${input.uid}`,
    "admin",
    input.status === "Suspended" ? "Warning" : "Info"
  );
  writeLocalStore(store);
}

export async function deletePlatformUser(uid: string): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "delete_user", { uid });
    return;
  }
  const store = readLocalStore();
  const target = store.users.find((u) => u.uid === uid || u.id === uid);
  store.users = store.users.filter((u) => u.uid !== uid && u.id !== uid);
  appendLocalLog(
    store,
    "Local Admin",
    target?.organization || "Platform",
    `Deleted user ${target?.email ?? uid}`,
    "admin",
    "Critical"
  );
  writeLocalStore(store);
}

export async function sendUserPasswordReset(
  email: string,
  organization?: string
): Promise<{ resetLink: string }> {
  if (canUseCloudAdminApi()) {
    return callAdminApi<{ resetLink: string }>("POST", "send_password_reset", {
      email,
      organization,
    });
  }
  const store = readLocalStore();
  appendLocalLog(
    store,
    "Local Admin",
    organization || "Platform",
    `Generated password reset link for ${email}`,
    "auth"
  );
  writeLocalStore(store);
  return {
    resetLink: `https://adpilote.local/reset-password?email=${encodeURIComponent(email)}`,
  };
}

export async function bulkUpdatePlatformUsers(input: {
  uids: string[];
  role?: PlatformUserRole;
  status?: PlatformUserStatus;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "bulk_update_users", input);
    return;
  }
  const store = readLocalStore();
  const idSet = new Set(input.uids);
  store.users = store.users.map((u) =>
    idSet.has(u.uid) || idSet.has(u.id)
      ? {
          ...u,
          ...(input.role ? { role: input.role } : {}),
          ...(input.status ? { status: input.status } : {}),
        }
      : u
  );
  appendLocalLog(
    store,
    "Local Admin",
    "Platform",
    `Bulk updated ${input.uids.length} user(s)`,
    "admin",
    input.status === "Suspended" ? "Warning" : "Info"
  );
  writeLocalStore(store);
}

export async function fetchTenantOrganizations(): Promise<TenantOrganizationRecord[]> {
  if (canUseCloudAdminApi()) {
    const res = await callAdminApi<{ organizations: TenantOrganizationRecord[] }>(
      "GET",
      "organizations"
    );
    return res.organizations ?? [];
  }
  return readLocalStore().organizations;
}

export async function fetchTenantOrganizationsDirectory(): Promise<{
  organizations: TenantOrganizationRecord[];
  archivedWorkspaces: ArchivedWorkspaceSummary[];
}> {
  if (canUseCloudAdminApi()) {
    const res = await callAdminApi<{
      organizations: TenantOrganizationRecord[];
      archivedWorkspaces?: ArchivedWorkspaceSummary[];
    }>("GET", "organizations");
    return {
      organizations: res.organizations ?? [],
      archivedWorkspaces: res.archivedWorkspaces ?? [],
    };
  }
  return {
    organizations: readLocalStore().organizations,
    archivedWorkspaces: [],
  };
}

export async function inspectTenantWorkspace(
  uid: string
): Promise<WorkspaceInspectorPayload | null> {
  if (!uid) return null;
  if (canUseCloudAdminApi()) {
    return callAdminApi<WorkspaceInspectorPayload>("GET", "workspace_inspector", { uid });
  }
  const org = readLocalStore().organizations.find((o) => o.ownerUid === uid || o.id === uid);
  if (!org) return null;
  return {
    uid: org.ownerUid || org.id,
    archivedFromAdmin: false,
    selectedAgency: org.name,
    subscriptionPlan: org.planId,
    updatedAt: org.updatedAt,
    counts: {
      clients: org.clientsCount,
      adAccounts: org.metaAccountsCount,
      campaigns: org.campaignsCount,
      leads: org.leadsCount,
      teamMembers: org.usersCount,
      automationRules: 0,
      aiThreads: org.aiThreadsCount,
    },
    automationRules: [],
    recentSecurityLogs: [],
  };
}

export async function restoreTenantOrganization(input: {
  uid: string;
  name?: string;
  plan?: SubscriptionTier;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "restore_organization", input);
  }
}

export async function createTenantOrganization(input: {
  name: string;
  ownerEmail: string;
  plan: SubscriptionTier;
  seatLimit: number;
  metaAccountLimit: number;
  clientLimit?: number;
  status: SubscriptionStatus;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "create_organization", input);
    return;
  }
  const store = readLocalStore();
  const org: TenantOrganizationRecord = {
    id: `org-${Date.now()}`,
    ownerUid: `org-${Date.now()}`,
    ownerEmail: input.ownerEmail.trim(),
    name: input.name.trim(),
    plan: input.plan,
    planId: tierToPlanIdClient(input.plan),
    status: input.status,
    clientsCount: 0,
    metaAccountsCount: 0,
    usersCount: 1,
    campaignsCount: 0,
    leadsCount: 0,
    aiThreadsCount: 0,
    seatLimit: input.seatLimit,
    metaAccountLimit: input.metaAccountLimit,
    clientLimit: input.clientLimit ?? 25,
    renewalDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    billingProvider: "Manual",
    clientsSummary: [],
    metaAccountsSummary: [],
    updatedAt: new Date().toISOString(),
  };
  store.organizations.unshift(org);
  appendLocalLog(
    store,
    "Local Admin",
    org.name,
    `Created organization "${org.name}" (${org.plan})`,
    "admin"
  );
  writeLocalStore(store);
}

export async function updateTenantOrganization(input: {
  id: string;
  ownerUid?: string;
  name?: string;
  plan?: SubscriptionTier;
  status?: SubscriptionStatus;
  seatLimit?: number;
  metaAccountLimit?: number;
  clientLimit?: number;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "update_organization", input);
    return;
  }
  const store = readLocalStore();
  store.organizations = store.organizations.map((o) =>
    o.id === input.id
      ? {
          ...o,
          ...(input.name ? { name: input.name } : {}),
          ...(input.plan ? { plan: input.plan, planId: tierToPlanIdClient(input.plan) } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(typeof input.seatLimit === "number" ? { seatLimit: input.seatLimit } : {}),
          ...(typeof input.metaAccountLimit === "number"
            ? { metaAccountLimit: input.metaAccountLimit }
            : {}),
          ...(typeof input.clientLimit === "number" ? { clientLimit: input.clientLimit } : {}),
          updatedAt: new Date().toISOString(),
        }
      : o
  );
  appendLocalLog(
    store,
    "Local Admin",
    input.name || input.id,
    `Updated organization ${input.name || input.id}`,
    "admin",
    input.status === "Suspended" ? "Warning" : "Info"
  );
  writeLocalStore(store);
}

export async function deleteTenantOrganization(id: string): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "delete_organization", { id });
    return;
  }
  const store = readLocalStore();
  const target = store.organizations.find((o) => o.id === id);
  store.organizations = store.organizations.filter((o) => o.id !== id);
  appendLocalLog(
    store,
    "Local Admin",
    target?.name || id,
    `Deleted organization ${target?.name ?? id}`,
    "admin",
    "Critical"
  );
  writeLocalStore(store);
}

export async function fetchPlatformSubscriptions(): Promise<{
  subscriptions: TenantSubscriptionRecord[];
  invoices: PlatformInvoiceRecord[];
  webhookStatus: {
    stripeConfigured: boolean;
    razorpayConfigured: boolean;
    endpointPath: string;
  };
}> {
  if (canUseCloudAdminApi()) {
    return callAdminApi("GET", "subscriptions");
  }
  const store = readLocalStore();
  return {
    subscriptions: store.organizations.map((o) => ({
      id: o.id,
      ownerUid: o.ownerUid,
      organization: o.name,
      ownerEmail: o.ownerEmail,
      tier: o.plan,
      planId: o.planId,
      renewalDate: o.renewalDate,
      status:
        o.status === "Suspended" || o.status === "Canceled" ? "Past Due" : o.status,
      billingProvider: o.billingProvider,
      externalSubId: o.externalSubId,
    })),
    invoices: store.invoices,
    webhookStatus: {
      stripeConfigured: false,
      razorpayConfigured: false,
      endpointPath: "/api/billing-webhook",
    },
  };
}

export async function updatePlatformSubscription(input: {
  id: string;
  ownerUid?: string;
  organization: string;
  tier: SubscriptionTier;
  status: "Active" | "Trialing" | "Past Due";
  renewalDate?: string;
  billingProvider?: "Manual" | "Stripe" | "Razorpay";
  externalSubId?: string;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "update_subscription", input);
    return;
  }
  const store = readLocalStore();
  store.organizations = store.organizations.map((o) =>
    o.id === input.id
      ? {
          ...o,
          plan: input.tier,
          planId: tierToPlanIdClient(input.tier),
          status: input.status,
          ...(input.renewalDate ? { renewalDate: input.renewalDate } : {}),
          ...(input.billingProvider ? { billingProvider: input.billingProvider } : {}),
          ...(input.externalSubId !== undefined ? { externalSubId: input.externalSubId } : {}),
        }
      : o
  );
  appendLocalLog(
    store,
    "Local Admin",
    input.organization,
    `Updated subscription for ${input.organization} -> ${input.tier} (${input.status})`,
    "billing"
  );
  writeLocalStore(store);
}

export async function createPlatformInvoice(input: {
  organizationId: string;
  ownerUid?: string;
  organizationName: string;
  tier: string;
  amountInr: number;
  status?: string;
}): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "create_invoice", input);
    return;
  }
  const store = readLocalStore();
  const invId = `INV-${Date.now().toString().slice(-6)}`;
  store.invoices.unshift({
    id: invId,
    invoiceNumber: invId,
    organizationId: input.organizationId,
    organizationName: input.organizationName,
    tier: input.tier,
    amountInr: input.amountInr,
    status: input.status ?? "Paid",
    provider: "Manual",
    billingDate: new Date().toISOString().slice(0, 10),
  });
  appendLocalLog(
    store,
    "Local Admin",
    input.organizationName,
    `Recorded invoice ${invId} (₹${input.amountInr})`,
    "billing"
  );
  writeLocalStore(store);
}

export async function updatePlatformInvoiceStatus(
  id: string,
  status: "Paid" | "Refunded" | "Void"
): Promise<void> {
  if (canUseCloudAdminApi()) {
    await callAdminApi("POST", "update_invoice_status", { id, status });
    return;
  }
  const store = readLocalStore();
  store.invoices = store.invoices.map((inv) => (inv.id === id ? { ...inv, status } : inv));
  appendLocalLog(store, "Local Admin", "Platform", `Marked invoice ${id} as ${status}`, "billing");
  writeLocalStore(store);
}

export async function fetchAiUsageTelemetry(localChatQueryCount = 0): Promise<AiUsageResponse> {
  if (canUseCloudAdminApi()) {
    return callAdminApi<AiUsageResponse>("GET", "ai_usage");
  }
  const store = readLocalStore();
  const audits = getLocalAiAuditRuns();
  const avgLatencyMs =
    audits.length > 0
      ? Math.round(audits.reduce((s, a) => s + a.latencyMs, 0) / audits.length)
      : null;

  return {
    queries30d: localChatQueryCount,
    automatedAudits30d: audits.length,
    avgLatencyMs,
    guardrailBlocks30d: 0,
    totalTokens30d: 0,
    estimatedCostUsd30d: 0,
    config: store.aiConfig,
    perTenant: [],
    recentEvents: [],
  };
}

export async function updatePlatformAiConfig(config: PlatformAiConfig): Promise<PlatformAiConfig> {
  if (canUseCloudAdminApi()) {
    const res = await callAdminApi<{ config: PlatformAiConfig }>("POST", "update_ai_config", {
      ...config,
    });
    return res.config;
  }
  const store = readLocalStore();
  store.aiConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
    updatedBy: "Local Admin",
  };
  appendLocalLog(
    store,
    "Local Admin",
    "Platform",
    `Updated AI guardrails (${config.maxQueriesPerUserPerDay}/day, ${config.maxTokensPerRequest} tokens)`,
    "ai"
  );
  writeLocalStore(store);
  return store.aiConfig;
}

export async function fetchMetaApiUsageTelemetry(options?: {
  range?: "1h" | "24h" | "7d";
  uid?: string;
}): Promise<ApiUsageResponse> {
  if (canUseCloudAdminApi()) {
    return callAdminApi<ApiUsageResponse>("GET", "api_usage", {
      range: options?.range ?? "24h",
      uid: options?.uid ?? "",
    });
  }

  const allCalls = getLocalMetaTelemetry();
  const cutoffMs =
    options?.range === "1h"
      ? Date.now() - 3_600_000
      : options?.range === "7d"
        ? Date.now() - 7 * 86_400_000
        : Date.now() - 24 * 3_600_000;
  const calls = allCalls.filter((c) => c.timestampMs >= cutoffMs);
  const calls24h = calls.length;
  const errors = calls.filter((c) => c.isError).length;
  const errorRatePct = calls24h > 0 ? Math.round((errors / calls24h) * 10000) / 100 : 0;
  const avgLatencyMs =
    calls24h > 0
      ? Math.round(calls.reduce((s, c) => s + c.latencyMs, 0) / calls24h)
      : null;
  const usageSamples = calls
    .map((c) => c.appUsagePct)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const rateLimitHeadroomPct =
    usageSamples.length > 0 ? Math.max(0, 100 - Math.max(...usageSamples.slice(0, 10))) : null;

  const byEndpointMap = new Map<
    string,
    { endpoint: string; calls: number; errors: number; latencySum: number; lastStatus: number; lastCalledAt: string }
  >();
  for (const c of calls) {
    const cur = byEndpointMap.get(c.endpoint) ?? {
      endpoint: c.endpoint,
      calls: 0,
      errors: 0,
      latencySum: 0,
      lastStatus: c.statusCode,
      lastCalledAt: new Date(c.timestampMs).toISOString(),
    };
    cur.calls += 1;
    if (c.isError) cur.errors += 1;
    cur.latencySum += c.latencyMs;
    byEndpointMap.set(c.endpoint, cur);
  }

  return {
    calls24h,
    avgLatencyMs,
    rateLimitHeadroomPct,
    errorRatePct,
    byEndpoint: Array.from(byEndpointMap.values()).map((e) => ({
      endpoint: e.endpoint,
      calls: e.calls,
      avgLatencyMs: Math.round(e.latencySum / Math.max(1, e.calls)),
      errorRatePct: Math.round((e.errors / Math.max(1, e.calls)) * 10000) / 100,
      lastStatus: e.lastStatus,
      lastCalledAt: e.lastCalledAt,
    })),
    recentCalls: calls.slice(0, 40).map((c, idx) => ({
      id: `local-${c.timestampMs}-${idx}`,
      endpoint: c.endpoint,
      method: c.method,
      statusCode: c.statusCode,
      latencyMs: c.latencyMs,
      isError: c.isError,
      errorMessage: c.errorMessage ?? null,
      appUsagePct: c.appUsagePct ?? null,
      timestampIso: new Date(c.timestampMs).toISOString(),
    })),
  };
}

export async function fetchSystemHealth(): Promise<{
  checkedAt: string;
  services: CoreServiceHealthRecord[];
}> {
  if (canUseCloudAdminApi()) {
    return callAdminApi("GET", "system_health");
  }
  return {
    checkedAt: "",
    services: [],
  };
}

export async function fetchPlatformLogs(options?: {
  since?: string;
  until?: string;
  limit?: number;
}): Promise<PlatformLogRecord[]> {
  if (canUseCloudAdminApi()) {
    const res = await callAdminApi<{ logs: PlatformLogRecord[] }>("GET", "logs", {
      since: options?.since ?? "",
      until: options?.until ?? "",
      limit: options?.limit ?? 300,
    });
    return res.logs ?? [];
  }
  const logs = readLocalStore().logs;
  return logs.filter((l) => {
    const day = l.timestamp.slice(0, 10);
    if (options?.since && day < options.since) return false;
    if (options?.until && day > options.until) return false;
    return true;
  });
}

export function downloadAdminCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  if (typeof window === "undefined") return;
  const escape = (val: string | number | boolean | null | undefined) => {
    const s = val === null || val === undefined ? "" : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\n"
  );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

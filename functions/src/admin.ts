import { createHmac, timingSafeEqual } from "crypto";
import { getAuth, type UserRecord } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { onRequest, type Request } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import {
  DEFAULT_AI_CONFIG,
  defaultQuotasForPlan,
  ensureAdminApp,
  getAdminDb,
  getPlatformAiConfig,
  incrementDailyApiRollup,
  planIdToTier,
  recordAiUsageEvent,
  requirePlatformAdmin,
  tierToPlanId,
  verifyAuthenticatedUser,
  writePlatformLog,
  type SubscriptionPlanId,
  type SubscriptionStatusLabel,
  type SubscriptionTierLabel,
} from "./shared";

type UserRole = "Org Owner" | "Agency Manager" | "Analyst" | "Client User";

interface WorkspaceStateSlice {
  selectedAgency?: string;
  subscriptionPlan?: string;
  clients?: Array<{
    id?: string;
    name?: string;
    totalSpend?: number;
    totalLeads?: number;
    status?: string;
    hidden?: boolean;
  }>;
  adAccounts?: Array<{
    id?: string;
    name?: string;
    permissionStatus?: string;
    spend30d?: number;
    hidden?: boolean;
  }>;
  campaigns?: Array<{
    id?: string;
    name?: string;
    status?: string;
    spent?: number;
    results?: number;
  }>;
  leads?: unknown[];
  teamMembers?: Array<{
    id?: string;
    name?: string;
    email?: string;
    role?: string;
    status?: string;
  }>;
  aiThreads?: Array<{
    id?: string;
    messages?: Array<{ sender?: string }>;
  }>;
}

interface WorkspaceDocData {
  ownerUid?: string;
  selectedAgency?: string;
  archivedFromAdmin?: boolean;
  state?: WorkspaceStateSlice;
  updatedAt?: { toDate?: () => Date } | string;
}

interface OrgDocData {
  id?: string;
  ownerUid?: string;
  ownerEmail?: string;
  name?: string;
  plan?: SubscriptionTierLabel;
  planId?: SubscriptionPlanId;
  status?: SubscriptionStatusLabel;
  seatLimit?: number;
  metaAccountLimit?: number;
  clientLimit?: number;
  renewalDate?: string;
  billingProvider?: "Manual" | "Stripe" | "Razorpay";
  externalSubId?: string;
  externalCustomerId?: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

function formatDateIso(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object" && val !== null && "toDate" in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === "function") {
      return fn().toISOString();
    }
  }
  return "";
}

function addDaysIso(days: number): string {
  const dt = new Date(Date.now() + days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

function getActionFromRequest(req: Request): string {
  const qAction = typeof req.query.action === "string" ? req.query.action.trim() : "";
  if (qAction) return qAction;
  const body = req.body as Record<string, unknown> | undefined;
  if (body && typeof body.action === "string" && body.action.trim()) {
    return body.action.trim();
  }
  const pathParts = (req.path || "").split("/").filter(Boolean);
  return pathParts[pathParts.length - 1] ?? "";
}

function sendHttpError(res: { status: (code: number) => { json: (body: unknown) => void } }, err: unknown): void {
  const statusCode =
    typeof err === "object" && err !== null && "statusCode" in err
      ? Number((err as { statusCode: number }).statusCode) || 500
      : 500;
  const message = err instanceof Error ? err.message : "Internal server error";
  res.status(statusCode).json({ error: message });
}

async function listAllAuthUsers(): Promise<UserRecord[]> {
  ensureAdminApp();
  const auth = getAuth();
  const users: UserRecord[] = [];
  let pageToken: string | undefined;
  do {
    const result = await auth.listUsers(1000, pageToken);
    users.push(...result.users);
    pageToken = result.pageToken;
  } while (pageToken);
  return users;
}

async function purgeUserTelemetry(uid: string): Promise<void> {
  const db = getAdminDb();
  for (const colName of ["aiUsageEvents", "metaApiUsageEvents"] as const) {
    for (let batchIdx = 0; batchIdx < 10; batchIdx += 1) {
      const snap = await db.collection(colName).where("uid", "==", uid).limit(400).get();
      if (snap.empty) break;
      const batch = db.batch();
      for (const doc of snap.docs) {
        batch.delete(doc.ref);
      }
      await batch.commit();
      if (snap.size < 400) break;
    }
  }
}

async function buildUnifiedOrganizations() {
  const db = getAdminDb();
  const [orgSnap, wsSnap, userSnap] = await Promise.all([
    db.collection("organizations").get(),
    db.collection("workspaces").get(),
    db.collection("users").get(),
  ]);

  const userEmailByUid = new Map<string, string>();
  const userUidByEmail = new Map<string, string>();
  const userCountByOrgName = new Map<string, number>();
  for (const doc of userSnap.docs) {
    const data = doc.data();
    const uid = typeof data.uid === "string" ? data.uid : doc.id;
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    if (email) {
      userEmailByUid.set(uid, email);
      userUidByEmail.set(email, uid);
    }
    const orgName = typeof data.organization === "string" ? data.organization.trim().toLowerCase() : "";
    if (orgName) {
      userCountByOrgName.set(orgName, (userCountByOrgName.get(orgName) ?? 0) + 1);
    }
  }

  const wsByUid = new Map<string, WorkspaceDocData>();
  for (const doc of wsSnap.docs) {
    wsByUid.set(doc.id, doc.data() as WorkspaceDocData);
  }

  const seenWorkspaceUids = new Set<string>();
  const orgs: Array<{
    id: string;
    ownerUid: string;
    ownerEmail: string;
    name: string;
    plan: SubscriptionTierLabel;
    planId: SubscriptionPlanId;
    status: SubscriptionStatusLabel;
    clientsCount: number;
    metaAccountsCount: number;
    usersCount: number;
    campaignsCount: number;
    leadsCount: number;
    aiThreadsCount: number;
    seatLimit: number;
    metaAccountLimit: number;
    clientLimit: number;
    renewalDate: string;
    billingProvider: "Manual" | "Stripe" | "Razorpay";
    externalSubId?: string;
    clientsSummary: Array<{ id: string; name: string; status: string; totalSpend: number; totalLeads: number }>;
    metaAccountsSummary: Array<{ id: string; name: string; permissionStatus: string; spend30d: number }>;
    teamMembersSummary: Array<{ id: string; name: string; email: string; role: string; status: string }>;
    campaignsSummary: Array<{ id: string; name: string; status: string; spent: number; results: number }>;
    updatedAt: string;
  }> = [];

  for (const doc of orgSnap.docs) {
    const data = doc.data() as OrgDocData;
    const normalizedOwnerEmail = (data.ownerEmail ?? "").trim().toLowerCase();
    const resolvedOwnerUid =
      data.ownerUid ||
      (normalizedOwnerEmail ? userUidByEmail.get(normalizedOwnerEmail) ?? "" : "") ||
      (wsByUid.has(doc.id) ? doc.id : "");
    const ownerUid = resolvedOwnerUid || doc.id;
    const ws = wsByUid.get(ownerUid);
    if (ws) seenWorkspaceUids.add(ownerUid);
    // Backfill ownerUid lazily when an invited owner signs up later
    if (!data.ownerUid && resolvedOwnerUid) {
      void doc.ref.set({ ownerUid: resolvedOwnerUid }, { merge: true }).catch(() => undefined);
    }

    const state = ws?.state ?? {};
    const clients = (state.clients ?? []).filter((c) => !c.hidden);
    const adAccounts = (state.adAccounts ?? []).filter((a) => !a.hidden);
    const planId = data.planId ?? tierToPlanId(data.plan ?? state.subscriptionPlan);
    const plan = data.plan ?? planIdToTier(planId);
    const quotas = defaultQuotasForPlan(planId);
    const orgName = data.name?.trim() || ws?.selectedAgency || state.selectedAgency || `Workspace ${ownerUid.slice(0, 6)}`;
    const memberCount = Math.max(
      state.teamMembers?.length ?? 0,
      userCountByOrgName.get(orgName.toLowerCase()) ?? 0,
      ownerUid ? 1 : 0
    );

    orgs.push({
      id: doc.id,
      ownerUid,
      ownerEmail: data.ownerEmail || userEmailByUid.get(ownerUid) || "",
      name: orgName,
      plan,
      planId,
      status: data.status ?? "Active",
      clientsCount: clients.length,
      metaAccountsCount: adAccounts.length,
      usersCount: memberCount,
      campaignsCount: state.campaigns?.length ?? 0,
      leadsCount: state.leads?.length ?? 0,
      aiThreadsCount: state.aiThreads?.length ?? 0,
      seatLimit: typeof data.seatLimit === "number" ? data.seatLimit : quotas.seatLimit,
      metaAccountLimit:
        typeof data.metaAccountLimit === "number" ? data.metaAccountLimit : quotas.metaAccountLimit,
      clientLimit: typeof data.clientLimit === "number" ? data.clientLimit : quotas.clientLimit,
      renewalDate: data.renewalDate || addDaysIso(30),
      billingProvider: data.billingProvider ?? "Manual",
      externalSubId: data.externalSubId,
      clientsSummary: clients.slice(0, 25).map((c) => ({
        id: String(c.id ?? ""),
        name: String(c.name ?? "Unnamed Client"),
        status: String(c.status ?? "Active"),
        totalSpend: Number(c.totalSpend ?? 0),
        totalLeads: Number(c.totalLeads ?? 0),
      })),
      metaAccountsSummary: adAccounts.slice(0, 25).map((a) => ({
        id: String(a.id ?? ""),
        name: String(a.name ?? "Ad Account"),
        permissionStatus: String(a.permissionStatus ?? "Healthy"),
        spend30d: Number(a.spend30d ?? 0),
      })),
      teamMembersSummary: (state.teamMembers ?? []).slice(0, 25).map((m, idx) => ({
        id: String(m.id ?? `tm-${idx}`),
        name: String(m.name ?? "Member"),
        email: String(m.email ?? ""),
        role: String(m.role ?? "Analyst"),
        status: String(m.status ?? "Active"),
      })),
      campaignsSummary: (state.campaigns ?? []).slice(0, 20).map((c, idx) => ({
        id: String(c.id ?? `camp-${idx}`),
        name: String(c.name ?? "Campaign"),
        status: String(c.status ?? "Active"),
        spent: Number(c.spent ?? 0),
        results: Number(c.results ?? 0),
      })),
      updatedAt: data.updatedAtIso || formatDateIso(ws?.updatedAt) || new Date().toISOString(),
    });
  }

  for (const [uid, ws] of wsByUid.entries()) {
    if (seenWorkspaceUids.has(uid) || ws.archivedFromAdmin) continue;
    const state = ws.state ?? {};
    const clients = (state.clients ?? []).filter((c) => !c.hidden);
    const adAccounts = (state.adAccounts ?? []).filter((a) => !a.hidden);
    const planId = tierToPlanId(state.subscriptionPlan);
    const plan = planIdToTier(planId);
    const quotas = defaultQuotasForPlan(planId);
    const orgName = ws.selectedAgency || state.selectedAgency || `Workspace ${uid.slice(0, 6)}`;
    const memberCount = Math.max(
      state.teamMembers?.length ?? 0,
      userCountByOrgName.get(orgName.toLowerCase()) ?? 0,
      1
    );

    orgs.push({
      id: uid,
      ownerUid: uid,
      ownerEmail: userEmailByUid.get(uid) || "",
      name: orgName,
      plan,
      planId,
      status: "Active",
      clientsCount: clients.length,
      metaAccountsCount: adAccounts.length,
      usersCount: memberCount,
      campaignsCount: state.campaigns?.length ?? 0,
      leadsCount: state.leads?.length ?? 0,
      aiThreadsCount: state.aiThreads?.length ?? 0,
      seatLimit: quotas.seatLimit,
      metaAccountLimit: quotas.metaAccountLimit,
      clientLimit: quotas.clientLimit,
      renewalDate: addDaysIso(30),
      billingProvider: "Manual",
      clientsSummary: clients.slice(0, 25).map((c) => ({
        id: String(c.id ?? ""),
        name: String(c.name ?? "Unnamed Client"),
        status: String(c.status ?? "Active"),
        totalSpend: Number(c.totalSpend ?? 0),
        totalLeads: Number(c.totalLeads ?? 0),
      })),
      metaAccountsSummary: adAccounts.slice(0, 25).map((a) => ({
        id: String(a.id ?? ""),
        name: String(a.name ?? "Ad Account"),
        permissionStatus: String(a.permissionStatus ?? "Healthy"),
        spend30d: Number(a.spend30d ?? 0),
      })),
      teamMembersSummary: (state.teamMembers ?? []).slice(0, 25).map((m, idx) => ({
        id: String(m.id ?? `tm-${idx}`),
        name: String(m.name ?? "Member"),
        email: String(m.email ?? ""),
        role: String(m.role ?? "Analyst"),
        status: String(m.status ?? "Active"),
      })),
      campaignsSummary: (state.campaigns ?? []).slice(0, 20).map((c, idx) => ({
        id: String(c.id ?? `camp-${idx}`),
        name: String(c.name ?? "Campaign"),
        status: String(c.status ?? "Active"),
        spent: Number(c.spent ?? 0),
        results: Number(c.results ?? 0),
      })),
      updatedAt: formatDateIso(ws.updatedAt) || new Date().toISOString(),
    });
  }

  return orgs.sort((a, b) => a.name.localeCompare(b.name));
}

async function buildUnifiedUsers() {
  const db = getAdminDb();
  const [authUsers, userDocsSnap, adminDocsSnap, wsDocsSnap] = await Promise.all([
    listAllAuthUsers(),
    db.collection("users").get(),
    db.collection("platformAdmins").get(),
    db.collection("workspaces").get(),
  ]);

  const userDocMap = new Map<string, Record<string, unknown>>();
  for (const d of userDocsSnap.docs) userDocMap.set(d.id, d.data());

  const adminSet = new Set<string>();
  for (const d of adminDocsSnap.docs) {
    if (d.data()?.enabled !== false) adminSet.add(d.id);
  }

  const wsOrgMap = new Map<string, string>();
  for (const d of wsDocsSnap.docs) {
    const ws = d.data() as WorkspaceDocData;
    const name = ws.selectedAgency || ws.state?.selectedAgency;
    if (name) wsOrgMap.set(d.id, name);
  }

  const seenUids = new Set<string>();
  const rows: Array<{
    id: string;
    uid: string;
    name: string;
    email: string;
    organization: string;
    role: UserRole;
    status: "Active" | "Suspended";
    isPlatformAdmin: boolean;
    provider: string;
    lastLoginAt: string;
    createdAt: string;
  }> = [];

  for (const au of authUsers) {
    seenUids.add(au.uid);
    const uDoc = userDocMap.get(au.uid) ?? {};
    const status: "Active" | "Suspended" =
      au.disabled || uDoc.status === "Suspended" ? "Suspended" : "Active";
    const isAdmin = adminSet.has(au.uid);
    const rawRole = typeof uDoc.role === "string" ? uDoc.role : "Org Owner";
    const validRoles: UserRole[] = ["Org Owner", "Agency Manager", "Analyst", "Client User"];
    const role: UserRole = validRoles.includes(rawRole as UserRole)
      ? (rawRole as UserRole)
      : "Org Owner";
    const org =
      (typeof uDoc.organization === "string" && uDoc.organization.trim()) ||
      wsOrgMap.get(au.uid) ||
      "AdPilot Workspace";

    rows.push({
      id: au.uid,
      uid: au.uid,
      name:
        (typeof uDoc.displayName === "string" && uDoc.displayName.trim()) ||
        au.displayName ||
        au.email?.split("@")[0] ||
        "User",
      email: au.email || (typeof uDoc.email === "string" ? uDoc.email : ""),
      organization: org,
      role,
      status,
      isPlatformAdmin: isAdmin,
      provider: au.providerData?.[0]?.providerId ?? "password",
      lastLoginAt:
        formatDateIso(uDoc.lastLoginAt) || au.metadata.lastSignInTime || "",
      createdAt: formatDateIso(uDoc.createdAt) || au.metadata.creationTime || "",
    });
  }

  for (const [uid, uDoc] of userDocMap.entries()) {
    if (seenUids.has(uid)) continue;
    const rawRole = typeof uDoc.role === "string" ? uDoc.role : "Org Owner";
    const validRoles: UserRole[] = ["Org Owner", "Agency Manager", "Analyst", "Client User"];
    const role: UserRole = validRoles.includes(rawRole as UserRole)
      ? (rawRole as UserRole)
      : "Org Owner";
    rows.push({
      id: uid,
      uid,
      name:
        (typeof uDoc.displayName === "string" && uDoc.displayName.trim()) ||
        (typeof uDoc.email === "string" ? uDoc.email.split("@")[0] : "User"),
      email: typeof uDoc.email === "string" ? uDoc.email : "",
      organization:
        (typeof uDoc.organization === "string" && uDoc.organization.trim()) ||
        wsOrgMap.get(uid) ||
        "AdPilot Workspace",
      role,
      status: uDoc.status === "Suspended" ? "Suspended" : "Active",
      isPlatformAdmin: adminSet.has(uid),
      provider: "firestore",
      lastLoginAt: formatDateIso(uDoc.lastLoginAt),
      createdAt: formatDateIso(uDoc.createdAt),
    });
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

async function syncWorkspacePlanAndName(params: {
  ownerUid?: string;
  planId?: SubscriptionPlanId;
  organizationName?: string;
}) {
  if (!params.ownerUid) return;
  const wsRef = getAdminDb().collection("workspaces").doc(params.ownerUid);
  const snap = await wsRef.get();
  if (!snap.exists) return;
  const patch: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (params.planId) {
    patch["state.subscriptionPlan"] = params.planId;
  }
  if (params.organizationName) {
    patch.selectedAgency = params.organizationName;
    patch["state.selectedAgency"] = params.organizationName;
  }
  await wsRef.update(patch);
}

export const platformAdmin = onRequest(
  {
    region: "us-central1",
    cors: true,
    maxInstances: 10,
    timeoutSeconds: 60,
  },
  async (req, res) => {
    try {
      const caller = await requirePlatformAdmin(req);
      const db = getAdminDb();
      const action = getActionFromRequest(req);
      const actorLabel = caller.email || caller.uid;

      if (req.method === "GET") {
        if (action === "overview" || action === "") {
          const since24h = Date.now() - 24 * 3_600_000;
          const since7d = Date.now() - 7 * 86_400_000;
          const since30d = Date.now() - 30 * 86_400_000;
          const dayKeys7d: string[] = [];
          for (let i = 6; i >= 0; i -= 1) {
            dayKeys7d.push(new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10));
          }
          const [orgs, users, api7dSnap, aiSnap, logsSnap, rollupSnaps] = await Promise.all([
            buildUnifiedOrganizations(),
            buildUnifiedUsers(),
            db.collection("metaApiUsageEvents").where("timestampMs", ">=", since7d).get(),
            db.collection("aiUsageEvents").where("timestampMs", ">=", since30d).get(),
            db.collection("platformLogs").orderBy("timestampMs", "desc").limit(10).get(),
            Promise.all(
              dayKeys7d.map((k) => db.collection("platformDailyStats").doc(k).get())
            ),
          ]);

          const api24hDocs = api7dSnap.docs.filter(
            (d) => Number(d.data()?.timestampMs ?? 0) >= since24h
          );
          const totalApiCalls = api24hDocs.length;
          const apiErrors = api24hDocs.filter((d) => Boolean(d.data()?.isError)).length;
          const apiSuccessRate =
            totalApiCalls > 0
              ? Math.round(((totalApiCalls - apiErrors) / totalApiCalls) * 1000) / 10
              : null;

          // Build 7-day daily activity series using rollup docs where populated, falling back to raw buckets
          const dayBuckets = new Map<
            string,
            { isoDate: string; date: string; apiCalls: number; aiQueries: number; errors: number; hasRollup: boolean }
          >();
          dayKeys7d.forEach((isoDate, idx) => {
            const dt = new Date(`${isoDate}T12:00:00Z`);
            const label = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
            const rollup = rollupSnaps[idx];
            if (rollup?.exists) {
              const r = rollup.data() ?? {};
              dayBuckets.set(isoDate, {
                isoDate,
                date: label,
                apiCalls: Number(r.apiCalls ?? 0),
                aiQueries: Number(r.aiQueries ?? 0),
                errors: Number(r.errors ?? 0),
                hasRollup: true,
              });
            } else {
              dayBuckets.set(isoDate, {
                isoDate,
                date: label,
                apiCalls: 0,
                aiQueries: 0,
                errors: 0,
                hasRollup: false,
              });
            }
          });

          for (const d of api7dSnap.docs) {
            const data = d.data();
            const ts = Number(data?.timestampMs ?? 0);
            if (!ts) continue;
            const key = new Date(ts).toISOString().slice(0, 10);
            const bucket = dayBuckets.get(key);
            if (bucket && !bucket.hasRollup) {
              bucket.apiCalls += 1;
              if (data?.isError) bucket.errors += 1;
            }
          }

          for (const d of aiSnap.docs) {
            const data = d.data();
            const ts = Number(data?.timestampMs ?? 0);
            if (!ts || ts < since7d) continue;
            const key = new Date(ts).toISOString().slice(0, 10);
            const bucket = dayBuckets.get(key);
            if (bucket && !bucket.hasRollup) {
              bucket.aiQueries += 1;
              if (data?.status === "error" || data?.status === "blocked") bucket.errors += 1;
            }
          }

          const dailySeries = Array.from(dayBuckets.values()).map(
            ({ isoDate, date, apiCalls, aiQueries, errors }) => ({
              isoDate,
              date,
              apiCalls,
              aiQueries,
              errors,
            })
          );

          const recentLogs = logsSnap.docs.slice(0, 8).map((d) => {
            const data = d.data();
            return {
              id: d.id,
              timestamp: String(data.timestampIso ?? ""),
              actor: String(data.actor ?? "System"),
              organization: String(data.organization ?? "Platform"),
              event: String(data.event ?? ""),
              category: String(data.category ?? "admin"),
              severity: (data.severity as "Info" | "Warning" | "Critical") ?? "Info",
            };
          });

          const connectedMetaAccounts = orgs.reduce((s, o) => s + o.metaAccountsCount, 0);
          const aiThreadsTotal = orgs.reduce((s, o) => s + o.aiThreadsCount, 0);
          const activeUsers = users.filter((u) => u.status === "Active").length;
          const activeSubs = orgs.filter((o) => o.status === "Active" || o.status === "Trialing").length;

          res.status(200).json({
            totalOrganizations: orgs.length,
            activeUsers,
            totalUsers: users.length,
            connectedMetaAccounts,
            apiSuccessRate,
            apiCalls24h: totalApiCalls,
            aiQueries30d: aiSnap.size,
            aiThreadsTotal,
            activeSubscriptions: activeSubs,
            recentLogsCount: logsSnap.size,
            dailySeries,
            recentLogs,
          });
          return;
        }

        if (action === "users") {
          const users = await buildUnifiedUsers();
          res.status(200).json({ users });
          return;
        }

        if (action === "organizations") {
          const organizations = await buildUnifiedOrganizations();
          const wsSnap = await db
            .collection("workspaces")
            .where("archivedFromAdmin", "==", true)
            .get();
          const archivedWorkspaces = wsSnap.docs.map((doc) => {
            const data = doc.data() as WorkspaceDocData;
            return {
              uid: doc.id,
              name:
                data.selectedAgency ||
                data.state?.selectedAgency ||
                `Workspace ${doc.id.slice(0, 6)}`,
              updatedAt: formatDateIso(data.updatedAt),
            };
          });
          res.status(200).json({ organizations, archivedWorkspaces });
          return;
        }

        if (action === "workspace_inspector") {
          const uid = String(req.query.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsSnap = await db.collection("workspaces").doc(uid).get();
          if (!wsSnap.exists) {
            res.status(404).json({ error: "Workspace document not found" });
            return;
          }
          const data = wsSnap.data() as WorkspaceDocData & {
            state?: WorkspaceStateSlice & {
              automationRules?: Array<{ id?: string; name?: string; status?: string; safetyMode?: string; executions?: number }>;
              securityLogs?: Array<{ id?: string; timestamp?: string; actor?: string; event?: string; severity?: string }>;
            };
          };
          const state = data.state ?? {};
          res.status(200).json({
            uid,
            archivedFromAdmin: Boolean(data.archivedFromAdmin),
            selectedAgency: data.selectedAgency || state.selectedAgency || "AdPilot Workspace",
            subscriptionPlan: state.subscriptionPlan || "agency",
            updatedAt: formatDateIso(data.updatedAt),
            counts: {
              clients: (state.clients ?? []).filter((c) => !c.hidden).length,
              adAccounts: (state.adAccounts ?? []).filter((a) => !a.hidden).length,
              campaigns: (state.campaigns ?? []).length,
              leads: (state.leads ?? []).length,
              teamMembers: (state.teamMembers ?? []).length,
              automationRules: (state.automationRules ?? []).length,
              aiThreads: (state.aiThreads ?? []).length,
            },
            automationRules: (state.automationRules ?? []).slice(0, 20),
            recentSecurityLogs: (state.securityLogs ?? []).slice(0, 15),
          });
          return;
        }

        if (action === "subscriptions") {
          const [orgs, invoicesSnap] = await Promise.all([
            buildUnifiedOrganizations(),
            db.collection("platformInvoices").orderBy("timestampMs", "desc").limit(100).get(),
          ]);

          const subscriptions = orgs.map((org) => ({
            id: org.id,
            ownerUid: org.ownerUid,
            organization: org.name,
            ownerEmail: org.ownerEmail,
            tier: org.plan,
            planId: org.planId,
            renewalDate: org.renewalDate,
            status:
              org.status === "Suspended" || org.status === "Canceled" ? "Past Due" : org.status,
            billingProvider: org.billingProvider,
            externalSubId: org.externalSubId ?? "",
          }));

          const invoices = invoicesSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Record<string, unknown>),
          }));

          res.status(200).json({
            subscriptions,
            invoices,
            webhookStatus: {
              stripeConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
              razorpayConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
              endpointPath: "/api/billing-webhook",
            },
          });
          return;
        }

        if (action === "ai_usage") {
          const since30d = Date.now() - 30 * 86_400_000;
          const [aiSnap, config, orgs] = await Promise.all([
            db.collection("aiUsageEvents").where("timestampMs", ">=", since30d).get(),
            getPlatformAiConfig(),
            buildUnifiedOrganizations(),
          ]);

          const events = aiSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Record<string, unknown>),
          })) as Array<{
            id: string;
            uid?: string;
            email?: string;
            mode?: string;
            model?: string;
            promptTokens?: number;
            completionTokens?: number;
            totalTokens?: number;
            estimatedCostUsd?: number;
            latencyMs?: number;
            status?: string;
            blockedReason?: string | null;
            timestampIso?: string;
            timestampMs?: number;
          }>;

          events.sort((a, b) => (b.timestampMs ?? 0) - (a.timestampMs ?? 0));

          const queries30d = events.filter((e) => e.mode !== "automated_audit").length;
          const automatedAudits30d = events.filter((e) => e.mode === "automated_audit").length;
          const guardrailBlocks30d = events.filter((e) => e.status === "blocked").length;
          const totalTokens30d = events.reduce((s, e) => s + Number(e.totalTokens ?? 0), 0);
          const estimatedCostUsd30d =
            Math.round(events.reduce((s, e) => s + Number(e.estimatedCostUsd ?? 0), 0) * 10000) /
            10000;
          const withLatency = events.filter((e) => Number(e.latencyMs ?? 0) > 0);
          const avgLatencyMs =
            withLatency.length > 0
              ? Math.round(
                  withLatency.reduce((s, e) => s + Number(e.latencyMs ?? 0), 0) / withLatency.length
                )
              : null;

          const orgByUid = new Map<string, string>();
          for (const o of orgs) {
            if (o.ownerUid) orgByUid.set(o.ownerUid, o.name);
          }

          const byTenantMap = new Map<
            string,
            {
              uid: string;
              email: string;
              organization: string;
              chatQueries: number;
              blueprints: number;
              audits: number;
              totalTokens: number;
              estimatedCostUsd: number;
              latencySum: number;
              latencyCount: number;
              blocks: number;
              lastActive: string;
            }
          >();

          for (const ev of events) {
            const uid = ev.uid || "unknown";
            const existing = byTenantMap.get(uid) ?? {
              uid,
              email: ev.email || uid,
              organization: orgByUid.get(uid) || "AdPilot Workspace",
              chatQueries: 0,
              blueprints: 0,
              audits: 0,
              totalTokens: 0,
              estimatedCostUsd: 0,
              latencySum: 0,
              latencyCount: 0,
              blocks: 0,
              lastActive: ev.timestampIso || "",
            };
            if (ev.mode === "campaign_builder") existing.blueprints += 1;
            else if (ev.mode === "automated_audit") existing.audits += 1;
            else existing.chatQueries += 1;
            existing.totalTokens += Number(ev.totalTokens ?? 0);
            existing.estimatedCostUsd += Number(ev.estimatedCostUsd ?? 0);
            if (Number(ev.latencyMs ?? 0) > 0) {
              existing.latencySum += Number(ev.latencyMs ?? 0);
              existing.latencyCount += 1;
            }
            if (ev.status === "blocked") existing.blocks += 1;
            if ((ev.timestampIso || "") > existing.lastActive) {
              existing.lastActive = ev.timestampIso || existing.lastActive;
            }
            byTenantMap.set(uid, existing);
          }

          const perTenant = Array.from(byTenantMap.values()).map((t) => ({
            uid: t.uid,
            email: t.email,
            organization: t.organization,
            chatQueries: t.chatQueries,
            blueprints: t.blueprints,
            audits: t.audits,
            totalTokens: t.totalTokens,
            estimatedCostUsd: Math.round(t.estimatedCostUsd * 10000) / 10000,
            avgLatencyMs: t.latencyCount > 0 ? Math.round(t.latencySum / t.latencyCount) : null,
            blocks: t.blocks,
            lastActive: t.lastActive,
          }));

          res.status(200).json({
            queries30d,
            automatedAudits30d,
            avgLatencyMs,
            guardrailBlocks30d,
            totalTokens30d,
            estimatedCostUsd30d,
            config,
            perTenant,
            recentEvents: events.slice(0, 40),
          });
          return;
        }

        if (action === "api_usage") {
          const rangeParam = String(req.query.range ?? "24h").toLowerCase();
          const uidFilter = typeof req.query.uid === "string" ? req.query.uid.trim() : "";
          const windowMs =
            rangeParam === "1h"
              ? 3_600_000
              : rangeParam === "7d"
                ? 7 * 86_400_000
                : 24 * 3_600_000;
          const sinceMs = Date.now() - windowMs;
          const snap = await db
            .collection("metaApiUsageEvents")
            .where("timestampMs", ">=", sinceMs)
            .get();

          const allCalls = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Record<string, unknown>),
          })) as Array<{
            id: string;
            uid?: string;
            email?: string;
            endpoint?: string;
            method?: string;
            statusCode?: number;
            latencyMs?: number;
            isError?: boolean;
            errorMessage?: string;
            appUsagePct?: number | null;
            timestampIso?: string;
            timestampMs?: number;
          }>;

          const tenantMap = new Map<string, string>();
          for (const c of allCalls) {
            if (c.uid) {
              tenantMap.set(c.uid, c.email || c.uid);
            }
          }
          const availableTenants = Array.from(tenantMap.entries()).map(([uid, label]) => ({
            uid,
            label,
          }));

          const calls = uidFilter ? allCalls.filter((c) => c.uid === uidFilter) : allCalls;
          calls.sort((a, b) => (b.timestampMs ?? 0) - (a.timestampMs ?? 0));

          const calls24h = calls.length;
          const errorsCount = calls.filter((c) => Boolean(c.isError)).length;
          const errorRatePct = calls24h > 0 ? (errorsCount / calls24h) * 100 : 0;
          const avgLatencyMs =
            calls24h > 0
              ? Math.round(calls.reduce((s, c) => s + Number(c.latencyMs ?? 0), 0) / calls24h)
              : null;

          const latestUsageSamples = calls
            .map((c) => c.appUsagePct)
            .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
          const maxObservedUsage =
            latestUsageSamples.length > 0 ? Math.max(...latestUsageSamples.slice(0, 10)) : null;
          const rateLimitHeadroomPct =
            maxObservedUsage !== null ? Math.max(0, Math.round((100 - maxObservedUsage) * 10) / 10) : null;

          const endpointMap = new Map<
            string,
            {
              endpoint: string;
              calls: number;
              errors: number;
              latencySum: number;
              lastStatus: number;
              lastCalledAt: string;
            }
          >();

          for (const c of calls) {
            const ep = c.endpoint || "unknown";
            const cur = endpointMap.get(ep) ?? {
              endpoint: ep,
              calls: 0,
              errors: 0,
              latencySum: 0,
              lastStatus: Number(c.statusCode ?? 200),
              lastCalledAt: c.timestampIso || "",
            };
            cur.calls += 1;
            if (c.isError) cur.errors += 1;
            cur.latencySum += Number(c.latencyMs ?? 0);
            if ((c.timestampIso || "") >= cur.lastCalledAt) {
              cur.lastCalledAt = c.timestampIso || cur.lastCalledAt;
              cur.lastStatus = Number(c.statusCode ?? 200);
            }
            endpointMap.set(ep, cur);
          }

          const byEndpoint = Array.from(endpointMap.values())
            .map((e) => ({
              endpoint: e.endpoint,
              calls: e.calls,
              avgLatencyMs: Math.round(e.latencySum / Math.max(1, e.calls)),
              errorRatePct: Math.round((e.errors / Math.max(1, e.calls)) * 10000) / 100,
              lastStatus: e.lastStatus,
              lastCalledAt: e.lastCalledAt,
            }))
            .sort((a, b) => b.calls - a.calls);

          res.status(200).json({
            calls24h,
            avgLatencyMs,
            rateLimitHeadroomPct,
            errorRatePct: Math.round(errorRatePct * 100) / 100,
            byEndpoint,
            recentCalls: calls.slice(0, 150),
            availableTenants,
          });
          return;
        }

        if (action === "system_health") {
          const authStart = Date.now();
          let authOk = true;
          let authDetail = "Operational";
          try {
            await getAuth().listUsers(1);
          } catch (err) {
            authOk = false;
            authDetail = err instanceof Error ? err.message : "Auth check failed";
          }
          const authLatency = Date.now() - authStart;

          const fsStart = Date.now();
          let fsOk = true;
          let fsDetail = "Read/Write OK";
          try {
            await db.collection("platformSettings").doc("aiConfig").get();
          } catch (err) {
            fsOk = false;
            fsDetail = err instanceof Error ? err.message : "Firestore check failed";
          }
          const fsLatency = Date.now() - fsStart;

          const metaStart = Date.now();
          let metaOk = true;
          let metaDetail = "Graph API v21.0 reachable";
          try {
            const r = await fetch("https://graph.facebook.com/v21.0/", {
              signal: AbortSignal.timeout(4000),
            });
            // Root returns 400 JSON from Meta Graph edge when reachable without token
            metaOk = r.status < 500;
            metaDetail = metaOk ? `Reachable (HTTP ${r.status})` : `HTTP ${r.status}`;
          } catch (err) {
            metaOk = false;
            metaDetail = err instanceof Error ? err.message : "Unreachable";
          }
          const metaLatency = Date.now() - metaStart;

          const geminiStart = Date.now();
          let geminiStatus: "Healthy" | "Degraded" = "Healthy";
          let geminiDetail = "Cloud Function ready";
          try {
            const r = await fetch("https://generativelanguage.googleapis.com/$discovery/rest?version=v1beta", {
              signal: AbortSignal.timeout(4000),
            });
            geminiStatus = r.ok ? "Healthy" : "Degraded";
            geminiDetail = r.ok ? "Gemini endpoint reachable" : `HTTP ${r.status}`;
          } catch (err) {
            geminiStatus = "Degraded";
            geminiDetail = err instanceof Error ? err.message : "Unreachable";
          }
          const geminiLatency = Date.now() - geminiStart;

          const [aiRecent, apiRecent] = await Promise.all([
            db.collection("aiUsageEvents").where("timestampMs", ">=", Date.now() - 3_600_000).get(),
            db.collection("metaApiUsageEvents").where("timestampMs", ">=", Date.now() - 3_600_000).get(),
          ]);

          res.status(200).json({
            checkedAt: new Date().toISOString(),
            services: [
              {
                id: "svc-auth",
                service: "Firebase Authentication",
                region: "global",
                latencyMs: authLatency,
                queueDepth: authDetail,
                status: authOk ? "Healthy" : "Degraded",
              },
              {
                id: "svc-firestore",
                service: "Cloud Firestore Database",
                region: "nam5 / us-central1",
                latencyMs: fsLatency,
                queueDepth: fsDetail,
                status: fsOk ? "Healthy" : "Degraded",
              },
              {
                id: "svc-gemini",
                service: "AI Analyst (Gemini Cloud Function)",
                region: "us-central1",
                latencyMs: geminiLatency,
                queueDepth: `${aiRecent.size} req/1h · ${geminiDetail}`,
                status: geminiStatus,
              },
              {
                id: "svc-meta",
                service: "Meta Marketing API Gateway",
                region: "graph.facebook.com",
                latencyMs: metaLatency,
                queueDepth: `${apiRecent.size} req/1h · ${metaDetail}`,
                status: metaOk ? "Healthy" : "Degraded",
              },
              {
                id: "svc-webhooks",
                service: "Billing & Meta Webhooks",
                region: "us-central1",
                latencyMs: 1,
                queueDepth: [
                  process.env.STRIPE_WEBHOOK_SECRET ? "Stripe HMAC" : null,
                  process.env.RAZORPAY_WEBHOOK_SECRET ? "Razorpay HMAC" : null,
                  process.env.META_WEBHOOK_VERIFY_TOKEN ? "Meta Leadgen" : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Manual / unsigned fallback",
                status: "Healthy",
              },
              {
                id: "svc-email",
                service: "Outbound Email Delivery",
                region: "us-central1",
                latencyMs: 1,
                queueDepth: process.env.RESEND_API_KEY?.trim()
                  ? "Resend API configured"
                  : process.env.EMAIL_WEBHOOK_URL?.trim()
                    ? "Email webhook configured"
                    : "Client mailto fallback (no server key)",
                status:
                  process.env.RESEND_API_KEY?.trim() || process.env.EMAIL_WEBHOOK_URL?.trim()
                    ? "Healthy"
                    : "Degraded",
              },
            ],
          });
          return;
        }

        if (action === "logs") {
          const limitNum = Math.min(500, Math.max(20, Number(req.query.limit ?? 300)));
          const sinceStr = typeof req.query.since === "string" ? req.query.since.trim() : "";
          const untilStr = typeof req.query.until === "string" ? req.query.until.trim() : "";
          const sinceMs = sinceStr ? Date.parse(`${sinceStr}T00:00:00.000Z`) : 0;
          const untilMs = untilStr ? Date.parse(`${untilStr}T23:59:59.999Z`) : 0;

          let query = db.collection("platformLogs").orderBy("timestampMs", "desc");
          if (sinceMs > 0) query = query.where("timestampMs", ">=", sinceMs);
          if (untilMs > 0) query = query.where("timestampMs", "<=", untilMs);

          const snap = await query.limit(limitNum).get();

          const logs = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              timestamp: String(data.timestampIso ?? ""),
              actor: String(data.actor ?? "System"),
              organization: String(data.organization ?? "Platform"),
              event: String(data.event ?? ""),
              category: String(data.category ?? "admin"),
              severity: (data.severity as "Info" | "Warning" | "Critical") ?? "Info",
            };
          });
          res.status(200).json({ logs });
          return;
        }

        res.status(400).json({ error: `Unknown admin GET action: ${action}` });
        return;
      }

      if (req.method === "POST") {
        const body = (req.body ?? {}) as Record<string, unknown>;

        if (action === "create_user") {
          const name = String(body.name ?? "").trim();
          const email = String(body.email ?? "").trim().toLowerCase();
          const organization = String(body.organization ?? "AdPilot Workspace").trim();
          const role = (String(body.role ?? "Analyst") as UserRole);
          const password = typeof body.password === "string" ? body.password : "";
          const makeAdmin = Boolean(body.isPlatformAdmin);

          if (!email || !email.includes("@")) {
            res.status(400).json({ error: "Valid email is required" });
            return;
          }
          if (!name) {
            res.status(400).json({ error: "User full name is required" });
            return;
          }

          ensureAdminApp();
          const auth = getAuth();
          const created = await auth.createUser({
            email,
            displayName: name,
            password: password.length >= 6 ? password : `${Math.random().toString(36).slice(2)}A1!`,
            emailVerified: false,
          });

          let inviteLink: string | undefined;
          if (password.length < 6) {
            inviteLink = await auth.generatePasswordResetLink(email).catch(() => undefined);
          }

          await db
            .collection("users")
            .doc(created.uid)
            .set(
              {
                uid: created.uid,
                email,
                displayName: name,
                organization,
                role,
                status: "Active",
                isPlatformAdmin: makeAdmin,
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
              },
              { merge: true }
            );

          if (makeAdmin) {
            await db
              .collection("platformAdmins")
              .doc(created.uid)
              .set({
                enabled: true,
                email,
                grantedBy: actorLabel,
                updatedAt: FieldValue.serverTimestamp(),
              });
          }

          // Sync new member into matching workspace's teamMembers if an org matches
          if (organization) {
            const matchingOrgs = await buildUnifiedOrganizations();
            const matchedOrg = matchingOrgs.find(
              (o) => o.name.toLowerCase() === organization.toLowerCase()
            );
            if (matchedOrg?.ownerUid) {
              const wsRef = db.collection("workspaces").doc(matchedOrg.ownerUid);
              const wsSnap = await wsRef.get();
              if (wsSnap.exists) {
                const wsData = wsSnap.data() as WorkspaceDocData;
                const existingMembers = wsData.state?.teamMembers ?? [];
                const alreadyExists = existingMembers.some(
                  (m) => (m.email ?? "").toLowerCase() === email
                );
                if (!alreadyExists) {
                  const initials = name
                    .split(/\s+/)
                    .map((p) => p[0] ?? "")
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();
                  const mappedWsRole =
                    role === "Org Owner" ? "Organization Owner" : role;
                  await wsRef.update({
                    "state.teamMembers": [
                      ...existingMembers,
                      {
                        id: created.uid,
                        name,
                        initials: initials || "US",
                        email,
                        role: mappedWsRole,
                        assignedClients: [],
                        status: "Invited",
                        lastActive: "Invite sent",
                      },
                    ],
                    updatedAt: FieldValue.serverTimestamp(),
                  });
                }
              }
            }
          }

          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization,
            event: `Created user ${name} (${email}) with role ${role}${makeAdmin ? " + Platform Admin" : ""}`,
            category: "admin",
            severity: makeAdmin ? "Warning" : "Info",
          });

          res.status(201).json({
            user: {
              id: created.uid,
              uid: created.uid,
              name,
              email,
              organization,
              role,
              status: "Active",
              isPlatformAdmin: makeAdmin,
              provider: "password",
              lastLoginAt: "",
              createdAt: new Date().toISOString(),
            },
            inviteLink,
          });
          return;
        }

        if (action === "update_user") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }

          const patch: Record<string, unknown> = {
            updatedAt: FieldValue.serverTimestamp(),
          };

          if (typeof body.role === "string") {
            patch.role = body.role;
          }
          if (typeof body.organization === "string" && body.organization.trim()) {
            patch.organization = body.organization.trim();
          }

          let nextStatus: "Active" | "Suspended" | undefined;
          if (body.status === "Active" || body.status === "Suspended") {
            if (uid === caller.uid && body.status === "Suspended") {
              res.status(400).json({ error: "You cannot suspend your own platform admin account" });
              return;
            }
            nextStatus = body.status;
            patch.status = nextStatus;
            await getAuth().updateUser(uid, { disabled: nextStatus === "Suspended" });
          }

          if (typeof body.isPlatformAdmin === "boolean") {
            if (uid === caller.uid && !body.isPlatformAdmin) {
              res.status(400).json({ error: "You cannot revoke your own platform admin access" });
              return;
            }
            patch.isPlatformAdmin = body.isPlatformAdmin;
            await db
              .collection("platformAdmins")
              .doc(uid)
              .set(
                {
                  enabled: body.isPlatformAdmin,
                  updatedBy: actorLabel,
                  updatedAt: FieldValue.serverTimestamp(),
                },
                { merge: true }
              );
          }

          await db.collection("users").doc(uid).set(patch, { merge: true });

          // Keep matching owner workspace teamMembers role in sync
          if (typeof body.role === "string" || typeof body.organization === "string") {
            const userSnap = await db.collection("users").doc(uid).get();
            const userEmail = String(userSnap.data()?.email ?? "").toLowerCase();
            const orgName = String(body.organization ?? userSnap.data()?.organization ?? "").trim();
            if (orgName && userEmail) {
              const orgs = await buildUnifiedOrganizations();
              const matchedOrg = orgs.find((o) => o.name.toLowerCase() === orgName.toLowerCase());
              if (matchedOrg?.ownerUid) {
                const wsRef = db.collection("workspaces").doc(matchedOrg.ownerUid);
                const wsSnap = await wsRef.get();
                if (wsSnap.exists) {
                  const wsData = wsSnap.data() as WorkspaceDocData;
                  const members = wsData.state?.teamMembers ?? [];
                  const mappedRole = body.role === "Org Owner" ? "Organization Owner" : body.role;
                  const nextMembers = members.map((m) =>
                    m.id === uid || (m.email ?? "").toLowerCase() === userEmail
                      ? { ...m, ...(mappedRole ? { role: mappedRole } : {}) }
                      : m
                  );
                  await wsRef.update({ "state.teamMembers": nextMembers });
                }
              }
            }
          }

          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: String(body.organization ?? "Platform"),
            event: `Updated user ${uid}${patch.role ? ` · role=${String(patch.role)}` : ""}${nextStatus ? ` · status=${nextStatus}` : ""}${typeof body.isPlatformAdmin === "boolean" ? ` · admin=${String(body.isPlatformAdmin)}` : ""}`,
            category: "admin",
            severity: nextStatus === "Suspended" || typeof body.isPlatformAdmin === "boolean" ? "Warning" : "Info",
          });

          res.status(200).json({ ok: true });
          return;
        }

        if (action === "restore_organization") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsRef = db.collection("workspaces").doc(uid);
          const wsSnap = await wsRef.get();
          const wsData = (wsSnap.data() ?? {}) as WorkspaceDocData;
          const userSnap = await db.collection("users").doc(uid).get();
          const userData = userSnap.data() ?? {};
          const name = String(
            body.name ||
              wsData.selectedAgency ||
              wsData.state?.selectedAgency ||
              userData.organization ||
              `Workspace ${uid.slice(0, 6)}`
          ).trim();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const quotas = defaultQuotasForPlan(planId);
          const nowIso = new Date().toISOString();

          if (wsSnap.exists) {
            await wsRef.set({ archivedFromAdmin: false }, { merge: true });
          }

          await db
            .collection("organizations")
            .doc(uid)
            .set(
              {
                id: uid,
                ownerUid: uid,
                ownerEmail: String(userData.email ?? ""),
                name,
                plan,
                planId,
                status: "Active",
                seatLimit: quotas.seatLimit,
                metaAccountLimit: quotas.metaAccountLimit,
                clientLimit: quotas.clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                updatedAtIso: nowIso,
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid: uid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Restored organization workspace "${name}" (${uid})`,
            category: "admin",
            severity: "Info",
          });

          res.status(200).json({ ok: true, id: uid });
          return;
        }

        if (action === "send_password_reset") {
          const email = String(body.email ?? "").trim().toLowerCase();
          if (!email || !email.includes("@")) {
            res.status(400).json({ error: "Valid user email is required" });
            return;
          }
          const resetLink = await getAuth().generatePasswordResetLink(email);
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: String(body.organization ?? "Platform"),
            event: `Generated password reset link for ${email}`,
            category: "auth",
            severity: "Info",
          });
          res.status(200).json({ resetLink });
          return;
        }

        if (action === "bulk_update_users") {
          const uids = Array.isArray(body.uids)
            ? body.uids.map((u) => String(u).trim()).filter(Boolean)
            : [];
          if (uids.length === 0) {
            res.status(400).json({ error: "uids array is required" });
            return;
          }

          const role = typeof body.role === "string" ? body.role : undefined;
          const nextStatus =
            body.status === "Active" || body.status === "Suspended"
              ? body.status
              : undefined;

          let updatedCount = 0;
          for (const uid of uids.slice(0, 50)) {
            if (uid === caller.uid && nextStatus === "Suspended") continue;
            const patch: Record<string, unknown> = {
              updatedAt: FieldValue.serverTimestamp(),
            };
            if (role) patch.role = role;
            if (nextStatus) {
              patch.status = nextStatus;
              await getAuth().updateUser(uid, { disabled: nextStatus === "Suspended" });
            }
            await db.collection("users").doc(uid).set(patch, { merge: true });

          // Keep matching owner workspace teamMembers role in sync
          if (typeof body.role === "string" || typeof body.organization === "string") {
            const userSnap = await db.collection("users").doc(uid).get();
            const userEmail = String(userSnap.data()?.email ?? "").toLowerCase();
            const orgName = String(body.organization ?? userSnap.data()?.organization ?? "").trim();
            if (orgName && userEmail) {
              const orgs = await buildUnifiedOrganizations();
              const matchedOrg = orgs.find((o) => o.name.toLowerCase() === orgName.toLowerCase());
              if (matchedOrg?.ownerUid) {
                const wsRef = db.collection("workspaces").doc(matchedOrg.ownerUid);
                const wsSnap = await wsRef.get();
                if (wsSnap.exists) {
                  const wsData = wsSnap.data() as WorkspaceDocData;
                  const members = wsData.state?.teamMembers ?? [];
                  const mappedRole = body.role === "Org Owner" ? "Organization Owner" : body.role;
                  const nextMembers = members.map((m) =>
                    m.id === uid || (m.email ?? "").toLowerCase() === userEmail
                      ? { ...m, ...(mappedRole ? { role: mappedRole } : {}) }
                      : m
                  );
                  await wsRef.update({ "state.teamMembers": nextMembers });
                }
              }
            }
          }
            updatedCount += 1;
          }

          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: "Platform",
            event: `Bulk updated ${updatedCount} user(s)${role ? ` · role=${role}` : ""}${nextStatus ? ` · status=${nextStatus}` : ""}`,
            category: "admin",
            severity: nextStatus === "Suspended" ? "Warning" : "Info",
          });

          res.status(200).json({ ok: true, updatedCount });
          return;
        }

        if (action === "delete_user") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          if (uid === caller.uid) {
            res.status(400).json({ error: "You cannot delete your own active admin account" });
            return;
          }

          const targetUserSnap = await db.collection("users").doc(uid).get();
          const targetEmail = String(targetUserSnap.data()?.email ?? "").toLowerCase();

          await getAuth().deleteUser(uid).catch(() => undefined);
          await Promise.all([
            db.collection("users").doc(uid).delete().catch(() => undefined),
            db.collection("platformAdmins").doc(uid).delete().catch(() => undefined),
            db.collection("workspaces").doc(uid).delete().catch(() => undefined),
            db.collection("organizations").doc(uid).delete().catch(() => undefined),
            purgeUserTelemetry(uid).catch(() => undefined),
          ]);

          // Remove deleted user from any owner workspace teamMembers array
          if (targetEmail) {
            const wsSnap = await db.collection("workspaces").get();
            for (const wsDoc of wsSnap.docs) {
              const wsData = wsDoc.data() as WorkspaceDocData;
              const members = wsData.state?.teamMembers ?? [];
              const filtered = members.filter(
                (m) => m.id !== uid && (m.email ?? "").toLowerCase() !== targetEmail
              );
              if (filtered.length !== members.length) {
                await wsDoc.ref.update({ "state.teamMembers": filtered }).catch(() => undefined);
              }
            }
          }

          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: "Platform",
            event: `Deleted user account ${uid}`,
            category: "admin",
            severity: "Critical",
          });

          res.status(200).json({ ok: true });
          return;
        }

        if (action === "restore_organization") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsRef = db.collection("workspaces").doc(uid);
          const wsSnap = await wsRef.get();
          const wsData = (wsSnap.data() ?? {}) as WorkspaceDocData;
          const userSnap = await db.collection("users").doc(uid).get();
          const userData = userSnap.data() ?? {};
          const name = String(
            body.name ||
              wsData.selectedAgency ||
              wsData.state?.selectedAgency ||
              userData.organization ||
              `Workspace ${uid.slice(0, 6)}`
          ).trim();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const quotas = defaultQuotasForPlan(planId);
          const nowIso = new Date().toISOString();

          if (wsSnap.exists) {
            await wsRef.set({ archivedFromAdmin: false }, { merge: true });
          }

          await db
            .collection("organizations")
            .doc(uid)
            .set(
              {
                id: uid,
                ownerUid: uid,
                ownerEmail: String(userData.email ?? ""),
                name,
                plan,
                planId,
                status: "Active",
                seatLimit: quotas.seatLimit,
                metaAccountLimit: quotas.metaAccountLimit,
                clientLimit: quotas.clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                updatedAtIso: nowIso,
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid: uid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Restored organization workspace "${name}" (${uid})`,
            category: "admin",
            severity: "Info",
          });

          res.status(200).json({ ok: true, id: uid });
          return;
        }

        if (action === "create_organization") {
          const name = String(body.name ?? "").trim();
          const ownerEmail = String(body.ownerEmail ?? "").trim().toLowerCase();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const defaults = defaultQuotasForPlan(planId);
          const seatLimit = Math.max(1, Number(body.seatLimit ?? defaults.seatLimit));
          const metaAccountLimit = Math.max(1, Number(body.metaAccountLimit ?? defaults.metaAccountLimit));
          const clientLimit = Math.max(1, Number(body.clientLimit ?? defaults.clientLimit));
          const status = (String(body.status ?? "Active") as SubscriptionStatusLabel);

          if (!name) {
            res.status(400).json({ error: "Organization name is required" });
            return;
          }

          let ownerUid = "";
          if (ownerEmail) {
            const matchedAuth = await getAuth().getUserByEmail(ownerEmail).catch(() => null);
            if (matchedAuth) ownerUid = matchedAuth.uid;
          }

          const orgId = ownerUid || `org_${Date.now()}`;
          const nowIso = new Date().toISOString();
          await db
            .collection("organizations")
            .doc(orgId)
            .set(
              {
                id: orgId,
                ownerUid,
                ownerEmail,
                name,
                plan,
                planId,
                status,
                seatLimit,
                metaAccountLimit,
                clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                createdAtIso: nowIso,
                updatedAtIso: nowIso,
              },
              { merge: true }
            );
          if (ownerUid) {
            await db.collection("workspaces").doc(ownerUid).set({ archivedFromAdmin: false }, { merge: true }).catch(() => undefined);
          }

          await syncWorkspacePlanAndName({ ownerUid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Created organization "${name}" (${plan}, ${seatLimit} seats, ${metaAccountLimit} Meta accounts)`,
            category: "admin",
            severity: "Info",
          });

          res.status(201).json({ ok: true, id: orgId });
          return;
        }

        if (action === "update_organization") {
          const id = String(body.id ?? "").trim();
          if (!id) {
            res.status(400).json({ error: "Organization id is required" });
            return;
          }
          const existingSnap = await db.collection("organizations").doc(id).get();
          const existing = (existingSnap.data() ?? {}) as OrgDocData;
          const ownerUid = String(body.ownerUid ?? existing.ownerUid ?? id);

          const plan = (String(body.plan ?? existing.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const name = typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name;
          const status = (String(body.status ?? existing.status ?? "Active") as SubscriptionStatusLabel);
          const seatLimit = Math.max(1, Number(body.seatLimit ?? existing.seatLimit ?? defaultQuotasForPlan(planId).seatLimit));
          const metaAccountLimit = Math.max(
            1,
            Number(body.metaAccountLimit ?? existing.metaAccountLimit ?? defaultQuotasForPlan(planId).metaAccountLimit)
          );
          const clientLimit = Math.max(
            1,
            Number(body.clientLimit ?? existing.clientLimit ?? defaultQuotasForPlan(planId).clientLimit)
          );

          await db
            .collection("organizations")
            .doc(id)
            .set(
              {
                id,
                ownerUid,
                ...(name ? { name } : {}),
                plan,
                planId,
                status,
                seatLimit,
                metaAccountLimit,
                clientLimit,
                updatedAtIso: new Date().toISOString(),
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name || id,
            event: `Updated organization "${name || id}" · plan=${plan}, status=${status}, seats=${seatLimit}, metaAccounts=${metaAccountLimit}`,
            category: "admin",
            severity: status === "Suspended" ? "Warning" : "Info",
          });

          res.status(200).json({ ok: true });
          return;
        }

        if (action === "restore_organization") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsRef = db.collection("workspaces").doc(uid);
          const wsSnap = await wsRef.get();
          const wsData = (wsSnap.data() ?? {}) as WorkspaceDocData;
          const userSnap = await db.collection("users").doc(uid).get();
          const userData = userSnap.data() ?? {};
          const name = String(
            body.name ||
              wsData.selectedAgency ||
              wsData.state?.selectedAgency ||
              userData.organization ||
              `Workspace ${uid.slice(0, 6)}`
          ).trim();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const quotas = defaultQuotasForPlan(planId);
          const nowIso = new Date().toISOString();

          if (wsSnap.exists) {
            await wsRef.set({ archivedFromAdmin: false }, { merge: true });
          }

          await db
            .collection("organizations")
            .doc(uid)
            .set(
              {
                id: uid,
                ownerUid: uid,
                ownerEmail: String(userData.email ?? ""),
                name,
                plan,
                planId,
                status: "Active",
                seatLimit: quotas.seatLimit,
                metaAccountLimit: quotas.metaAccountLimit,
                clientLimit: quotas.clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                updatedAtIso: nowIso,
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid: uid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Restored organization workspace "${name}" (${uid})`,
            category: "admin",
            severity: "Info",
          });

          res.status(200).json({ ok: true, id: uid });
          return;
        }

        if (action === "delete_organization") {
          const id = String(body.id ?? "").trim();
          if (!id) {
            res.status(400).json({ error: "Organization id is required" });
            return;
          }
          const existingSnap = await db.collection("organizations").doc(id).get();
          const ownerUid = String(existingSnap.data()?.ownerUid ?? id);
          const orgName = String(existingSnap.data()?.name ?? id);
          await db.collection("organizations").doc(id).delete().catch(() => undefined);

          // Prevent auto-discovered workspace from immediately resurrecting the deleted org
          if (ownerUid) {
            const wsRef = db.collection("workspaces").doc(ownerUid);
            const wsSnap = await wsRef.get();
            if (wsSnap.exists) {
              await wsRef.update({ archivedFromAdmin: true }).catch(() => undefined);
            }
          }

          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: orgName,
            event: `Deleted organization record "${orgName}" (${id})`,
            category: "admin",
            severity: "Critical",
          });

          res.status(200).json({ ok: true });
          return;
        }

        if (action === "restore_organization") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsRef = db.collection("workspaces").doc(uid);
          const wsSnap = await wsRef.get();
          const wsData = (wsSnap.data() ?? {}) as WorkspaceDocData;
          const userSnap = await db.collection("users").doc(uid).get();
          const userData = userSnap.data() ?? {};
          const name = String(
            body.name ||
              wsData.selectedAgency ||
              wsData.state?.selectedAgency ||
              userData.organization ||
              `Workspace ${uid.slice(0, 6)}`
          ).trim();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const quotas = defaultQuotasForPlan(planId);
          const nowIso = new Date().toISOString();

          if (wsSnap.exists) {
            await wsRef.set({ archivedFromAdmin: false }, { merge: true });
          }

          await db
            .collection("organizations")
            .doc(uid)
            .set(
              {
                id: uid,
                ownerUid: uid,
                ownerEmail: String(userData.email ?? ""),
                name,
                plan,
                planId,
                status: "Active",
                seatLimit: quotas.seatLimit,
                metaAccountLimit: quotas.metaAccountLimit,
                clientLimit: quotas.clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                updatedAtIso: nowIso,
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid: uid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Restored organization workspace "${name}" (${uid})`,
            category: "admin",
            severity: "Info",
          });

          res.status(200).json({ ok: true, id: uid });
          return;
        }

        if (action === "update_subscription") {
          const id = String(body.id ?? "").trim();
          if (!id) {
            res.status(400).json({ error: "Subscription id is required" });
            return;
          }
          const existingSnap = await db.collection("organizations").doc(id).get();
          const existing = (existingSnap.data() ?? {}) as OrgDocData;
          const ownerUid = String(body.ownerUid ?? existing.ownerUid ?? id);
          const tier = (String(body.tier ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(tier);
          const status = (String(body.status ?? "Active") as SubscriptionStatusLabel);
          const renewalDate = String(body.renewalDate ?? existing.renewalDate ?? addDaysIso(30));
          const billingProvider = (String(body.billingProvider ?? existing.billingProvider ?? "Manual") as
            | "Manual"
            | "Stripe"
            | "Razorpay");
          const externalSubId =
            typeof body.externalSubId === "string" ? body.externalSubId.trim() : existing.externalSubId ?? "";
          const orgName = String(body.organization ?? existing.name ?? id);
          const quotas = defaultQuotasForPlan(planId);

          await db
            .collection("organizations")
            .doc(id)
            .set(
              {
                id,
                ownerUid,
                name: orgName,
                plan: tier,
                planId,
                status,
                renewalDate,
                billingProvider,
                externalSubId,
                seatLimit: existing.seatLimit ?? quotas.seatLimit,
                metaAccountLimit: existing.metaAccountLimit ?? quotas.metaAccountLimit,
                clientLimit: existing.clientLimit ?? quotas.clientLimit,
                updatedAtIso: new Date().toISOString(),
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid, planId });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: orgName,
            event: `Updated subscription for "${orgName}" -> ${tier} (${status}, renewal ${renewalDate})`,
            category: "billing",
            severity: status === "Past Due" ? "Warning" : "Info",
          });

          res.status(200).json({ ok: true });
          return;
        }

        if (action === "restore_organization") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsRef = db.collection("workspaces").doc(uid);
          const wsSnap = await wsRef.get();
          const wsData = (wsSnap.data() ?? {}) as WorkspaceDocData;
          const userSnap = await db.collection("users").doc(uid).get();
          const userData = userSnap.data() ?? {};
          const name = String(
            body.name ||
              wsData.selectedAgency ||
              wsData.state?.selectedAgency ||
              userData.organization ||
              `Workspace ${uid.slice(0, 6)}`
          ).trim();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const quotas = defaultQuotasForPlan(planId);
          const nowIso = new Date().toISOString();

          if (wsSnap.exists) {
            await wsRef.set({ archivedFromAdmin: false }, { merge: true });
          }

          await db
            .collection("organizations")
            .doc(uid)
            .set(
              {
                id: uid,
                ownerUid: uid,
                ownerEmail: String(userData.email ?? ""),
                name,
                plan,
                planId,
                status: "Active",
                seatLimit: quotas.seatLimit,
                metaAccountLimit: quotas.metaAccountLimit,
                clientLimit: quotas.clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                updatedAtIso: nowIso,
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid: uid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Restored organization workspace "${name}" (${uid})`,
            category: "admin",
            severity: "Info",
          });

          res.status(200).json({ ok: true, id: uid });
          return;
        }

        if (action === "create_invoice") {
          const organizationId = String(body.organizationId ?? "").trim();
          const organizationName = String(body.organizationName ?? "").trim();
          const tier = String(body.tier ?? "Agency Suite").trim();
          const amountInr = Number(body.amountInr ?? 0);
          const status = String(body.status ?? "Paid");

          if (!organizationId || !organizationName || !Number.isFinite(amountInr) || amountInr <= 0) {
            res.status(400).json({ error: "organizationId, organizationName, and positive amountInr are required" });
            return;
          }

          const invoiceId = `INV-${Date.now().toString().slice(-6)}`;
          const nowIso = new Date().toISOString();
          await db
            .collection("platformInvoices")
            .doc(invoiceId)
            .set({
              invoiceNumber: invoiceId,
              organizationId,
              ownerUid: String(body.ownerUid ?? organizationId),
              organizationName,
              tier,
              amountInr,
              status,
              provider: String(body.provider ?? "Manual"),
              billingDate: nowIso.slice(0, 10),
              timestampMs: Date.now(),
              createdAtIso: nowIso,
            });

          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: organizationName,
            event: `Recorded invoice ${invoiceId} (₹${amountInr.toLocaleString("en-IN")}) for ${tier}`,
            category: "billing",
            severity: "Info",
          });

          res.status(201).json({ ok: true, id: invoiceId });
          return;
        }

        if (action === "update_invoice_status") {
          const id = String(body.id ?? "").trim();
          const status = String(body.status ?? "").trim();
          if (!id || !["Paid", "Refunded", "Void"].includes(status)) {
            res.status(400).json({ error: "Valid invoice id and status (Paid | Refunded | Void) are required" });
            return;
          }
          const invRef = db.collection("platformInvoices").doc(id);
          const invSnap = await invRef.get();
          if (!invSnap.exists) {
            res.status(404).json({ error: "Invoice not found" });
            return;
          }
          await invRef.update({
            status,
            updatedAtIso: new Date().toISOString(),
          });
          const orgName = String(invSnap.data()?.organizationName ?? "Platform");
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: orgName,
            event: `Marked invoice ${id} as ${status}`,
            category: "billing",
            severity: status === "Paid" ? "Info" : "Warning",
          });
          res.status(200).json({ ok: true });
          return;
        }

        if (action === "restore_organization") {
          const uid = String(body.uid ?? "").trim();
          if (!uid) {
            res.status(400).json({ error: "uid is required" });
            return;
          }
          const wsRef = db.collection("workspaces").doc(uid);
          const wsSnap = await wsRef.get();
          const wsData = (wsSnap.data() ?? {}) as WorkspaceDocData;
          const userSnap = await db.collection("users").doc(uid).get();
          const userData = userSnap.data() ?? {};
          const name = String(
            body.name ||
              wsData.selectedAgency ||
              wsData.state?.selectedAgency ||
              userData.organization ||
              `Workspace ${uid.slice(0, 6)}`
          ).trim();
          const plan = (String(body.plan ?? "Agency Suite") as SubscriptionTierLabel);
          const planId = tierToPlanId(plan);
          const quotas = defaultQuotasForPlan(planId);
          const nowIso = new Date().toISOString();

          if (wsSnap.exists) {
            await wsRef.set({ archivedFromAdmin: false }, { merge: true });
          }

          await db
            .collection("organizations")
            .doc(uid)
            .set(
              {
                id: uid,
                ownerUid: uid,
                ownerEmail: String(userData.email ?? ""),
                name,
                plan,
                planId,
                status: "Active",
                seatLimit: quotas.seatLimit,
                metaAccountLimit: quotas.metaAccountLimit,
                clientLimit: quotas.clientLimit,
                renewalDate: addDaysIso(30),
                billingProvider: "Manual",
                updatedAtIso: nowIso,
              },
              { merge: true }
            );

          await syncWorkspacePlanAndName({ ownerUid: uid, planId, organizationName: name });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: name,
            event: `Restored organization workspace "${name}" (${uid})`,
            category: "admin",
            severity: "Info",
          });

          res.status(200).json({ ok: true, id: uid });
          return;
        }

        if (action === "update_ai_config") {
          const maxQueriesPerUserPerDay = Math.max(
            1,
            Math.min(10000, Number(body.maxQueriesPerUserPerDay ?? DEFAULT_AI_CONFIG.maxQueriesPerUserPerDay))
          );
          const rawTierLimits =
            typeof body.tierDailyLimits === "object" && body.tierDailyLimits !== null
              ? (body.tierDailyLimits as Record<string, unknown>)
              : {};
          const tierDailyLimits = {
            free: Math.max(
              1,
              Math.min(10000, Number(rawTierLimits.free ?? DEFAULT_AI_CONFIG.tierDailyLimits.free))
            ),
            pro: Math.max(
              1,
              Math.min(10000, Number(rawTierLimits.pro ?? maxQueriesPerUserPerDay))
            ),
            agency: Math.max(
              1,
              Math.min(10000, Number(rawTierLimits.agency ?? DEFAULT_AI_CONFIG.tierDailyLimits.agency))
            ),
          };
          const maxTokensPerRequest = Math.max(
            512,
            Math.min(8192, Number(body.maxTokensPerRequest ?? DEFAULT_AI_CONFIG.maxTokensPerRequest))
          );
          const guardrailsEnabled = Boolean(body.guardrailsEnabled ?? true);
          const campaignBuilderEnabled = Boolean(body.campaignBuilderEnabled ?? true);
          const nowIso = new Date().toISOString();

          const nextConfig = {
            maxQueriesPerUserPerDay,
            tierDailyLimits,
            maxTokensPerRequest,
            guardrailsEnabled,
            campaignBuilderEnabled,
            updatedAtIso: nowIso,
            updatedBy: actorLabel,
          };

          await db.collection("platformSettings").doc("aiConfig").set(nextConfig, { merge: true });
          await writePlatformLog({
            actorUid: caller.uid,
            actor: actorLabel,
            organization: "Platform",
            event: `Updated AI guardrails & tier limits (Starter=${tierDailyLimits.free}, Pro=${tierDailyLimits.pro}, Agency=${tierDailyLimits.agency}, tokens=${maxTokensPerRequest})`,
            category: "ai",
            severity: "Info",
          });

          res.status(200).json({ config: nextConfig });
          return;
        }

        res.status(400).json({ error: `Unknown admin POST action: ${action}` });
        return;
      }

      res.status(405).json({ error: "Method not allowed" });
    } catch (err) {
      sendHttpError(res, err);
    }
  }
);

export const telemetryIngest = onRequest(
  {
    region: "us-central1",
    cors: true,
    maxInstances: 10,
    timeoutSeconds: 30,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    try {
      const user = await verifyAuthenticatedUser(req);
      const db = getAdminDb();
      const body = (req.body ?? {}) as {
        type?: "meta_api_batch" | "ai_audit";
        events?: Array<{
          endpoint?: string;
          method?: string;
          statusCode?: number;
          latencyMs?: number;
          isError?: boolean;
          errorMessage?: string;
          appUsagePct?: number | null;
          timestampMs?: number;
        }>;
        audit?: {
          campaignsCount?: number;
          latencyMs?: number;
          model?: string;
        };
      };

      if (body.type === "ai_audit") {
        await recordAiUsageEvent({
          uid: user.uid,
          email: user.email ?? "",
          mode: "automated_audit",
          model: body.audit?.model || "adpilot-diagnostics-v1",
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          latencyMs: Math.max(1, Number(body.audit?.latencyMs ?? 12)),
          status: "ok",
        });
        res.status(200).json({ ok: true });
        return;
      }

      const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 25) : [];
      if (rawEvents.length === 0) {
        res.status(200).json({ ok: true, ingested: 0 });
        return;
      }

      const batch = db.batch();
      const nowMs = Date.now();
      const rollupByDay = new Map<string, { calls: number; errors: number }>();
      for (const ev of rawEvents) {
        const ref = db.collection("metaApiUsageEvents").doc();
        const tsMs = typeof ev.timestampMs === "number" && ev.timestampMs > 0 ? ev.timestampMs : nowMs;
        const dayKey = new Date(tsMs).toISOString().slice(0, 10);
        const dayAcc = rollupByDay.get(dayKey) ?? { calls: 0, errors: 0 };
        dayAcc.calls += 1;
        if (ev.isError) dayAcc.errors += 1;
        rollupByDay.set(dayKey, dayAcc);

        batch.set(ref, {
          uid: user.uid,
          email: user.email ?? "",
          endpoint: String(ev.endpoint ?? "unknown").slice(0, 140),
          method: String(ev.method ?? "GET").slice(0, 10),
          statusCode: Number(ev.statusCode ?? 200),
          latencyMs: Math.max(0, Math.round(Number(ev.latencyMs ?? 0))),
          isError: Boolean(ev.isError),
          errorMessage: ev.errorMessage ? String(ev.errorMessage).slice(0, 240) : null,
          appUsagePct:
            typeof ev.appUsagePct === "number" && Number.isFinite(ev.appUsagePct)
              ? Math.min(100, Math.max(0, ev.appUsagePct))
              : null,
          timestampMs: tsMs,
          timestampIso: new Date(tsMs).toISOString(),
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      await Promise.all([
        batch.commit(),
        ...Array.from(rollupByDay.entries()).map(([dayKey, counts]) =>
          incrementDailyApiRollup({ dayKey, calls: counts.calls, errors: counts.errors })
        ),
      ]);

      const serverErrors = rawEvents.filter(
        (e) => e.isError && (Number(e.statusCode ?? 0) >= 500 || Number(e.statusCode ?? 0) === 429)
      );
      if (serverErrors.length > 0) {
        await writePlatformLog({
          actorUid: user.uid,
          actor: user.email ?? user.uid,
          organization: "Meta Graph API",
          event: `Meta API ${serverErrors[0].statusCode} on ${serverErrors[0].endpoint}: ${serverErrors[0].errorMessage ?? "Upstream error"}`,
          category: "meta_api",
          severity: "Warning",
        });
      }

      res.status(200).json({ ok: true, ingested: rawEvents.length });
    } catch (err) {
      sendHttpError(res, err);
    }
  }
);

function verifyHmacHex(rawBody: Buffer, secret: string, expectedHex: string): boolean {
  const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(digest, "utf8");
  const b = Buffer.from(expectedHex, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const billingWebhook = onRequest(
  {
    region: "us-central1",
    cors: false,
    maxInstances: 5,
    timeoutSeconds: 30,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const provider = String(req.query.provider ?? "stripe").toLowerCase();
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), "utf8");

    if (provider === "razorpay") {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
      if (!secret) {
        res.status(503).json({ error: "RAZORPAY_WEBHOOK_SECRET is not configured" });
        return;
      }
      const sig = String(req.headers["x-razorpay-signature"] ?? "");
      if (!sig || !verifyHmacHex(rawBody, secret, sig)) {
        res.status(401).json({ error: "Invalid Razorpay webhook signature" });
        return;
      }
    } else {
      const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
      if (!secret) {
        res.status(503).json({ error: "STRIPE_WEBHOOK_SECRET is not configured" });
        return;
      }
      const sigHeader = String(req.headers["stripe-signature"] ?? "");
      const parts = Object.fromEntries(
        sigHeader.split(",").map((kv) => {
          const [k, v] = kv.split("=");
          return [k?.trim(), v?.trim()];
        })
      );
      const timestamp = parts.t;
      const v1 = parts.v1;
      if (!timestamp || !v1) {
        res.status(401).json({ error: "Missing Stripe signature header" });
        return;
      }
      const signedPayload = Buffer.from(`${timestamp}.${rawBody.toString("utf8")}`, "utf8");
      if (!verifyHmacHex(signedPayload, secret, v1)) {
        res.status(401).json({ error: "Invalid Stripe webhook signature" });
        return;
      }
    }

    try {
      const db = getAdminDb();
      const payload = (req.body ?? {}) as Record<string, unknown>;
      const eventType = String(payload.type ?? payload.event ?? "unknown");
      const dataObj = ((payload.data as Record<string, unknown> | undefined)?.object ??
        ((payload.payload as Record<string, unknown> | undefined)?.subscription as Record<string, unknown> | undefined)
          ?.entity ??
        {}) as Record<string, unknown>;
      const metadata = (dataObj.metadata ?? dataObj.notes ?? {}) as Record<string, unknown>;
      const externalSubId = String(dataObj.subscription ?? dataObj.id ?? "").trim();
      const externalCustomerId = String(dataObj.customer ?? "").trim();

      let orgId = String(metadata.organizationId ?? metadata.ownerUid ?? "").trim();
      let existingOrgData: OrgDocData | null = null;

      if (!orgId && externalSubId) {
        const subSnap = await db
          .collection("organizations")
          .where("externalSubId", "==", externalSubId)
          .limit(1)
          .get();
        if (!subSnap.empty) {
          orgId = subSnap.docs[0].id;
          existingOrgData = subSnap.docs[0].data() as OrgDocData;
        }
      }
      if (!orgId && externalCustomerId) {
        const custSnap = await db
          .collection("organizations")
          .where("externalCustomerId", "==", externalCustomerId)
          .limit(1)
          .get();
        if (!custSnap.empty) {
          orgId = custSnap.docs[0].id;
          existingOrgData = custSnap.docs[0].data() as OrgDocData;
        }
      }

      if (orgId) {
        if (!existingOrgData) {
          const snap = await db.collection("organizations").doc(orgId).get();
          if (snap.exists) existingOrgData = snap.data() as OrgDocData;
        }

        const lowerEvent = eventType.toLowerCase();
        const isCanceled =
          lowerEvent.includes("deleted") ||
          lowerEvent.includes("canceled") ||
          lowerEvent.includes("cancelled");
        const isFailed = lowerEvent.includes("failed") || lowerEvent.includes("halted");

        const tierRaw = isCanceled
          ? "free"
          : String(metadata.tier ?? metadata.planId ?? existingOrgData?.planId ?? "Agency Suite");
        const planId = tierToPlanId(tierRaw);
        const tier = planIdToTier(planId);
        const quotas = defaultQuotasForPlan(planId);

        const nextStatus: SubscriptionStatusLabel = isCanceled
          ? "Canceled"
          : isFailed
            ? "Past Due"
            : lowerEvent.includes("trial")
              ? "Trialing"
              : "Active";

        const resolvedOwnerUid = existingOrgData?.ownerUid || orgId;
        const orgName = String(metadata.organizationName ?? existingOrgData?.name ?? orgId);

        await db
          .collection("organizations")
          .doc(orgId)
          .set(
            {
              id: orgId,
              ownerUid: resolvedOwnerUid,
              name: orgName,
              plan: tier,
              planId,
              status: nextStatus,
              billingProvider: provider === "razorpay" ? "Razorpay" : "Stripe",
              ...(externalSubId ? { externalSubId } : {}),
              ...(externalCustomerId ? { externalCustomerId } : {}),
              seatLimit: quotas.seatLimit,
              metaAccountLimit: quotas.metaAccountLimit,
              clientLimit: quotas.clientLimit,
              renewalDate: addDaysIso(30),
              updatedAtIso: new Date().toISOString(),
            },
            { merge: true }
          );

        await syncWorkspacePlanAndName({ ownerUid: resolvedOwnerUid, planId });

        const amountMinor = Number(dataObj.amount_paid ?? dataObj.amount ?? 0);
        if (amountMinor > 0) {
          const invId = `INV-${Date.now().toString().slice(-6)}`;
          await db.collection("platformInvoices").doc(invId).set({
            invoiceNumber: invId,
            organizationId: orgId,
            ownerUid: resolvedOwnerUid,
            organizationName: orgName,
            tier,
            amountInr: Math.round(amountMinor / 100),
            status: nextStatus === "Past Due" ? "Failed" : "Paid",
            provider: provider === "razorpay" ? "Razorpay" : "Stripe",
            billingDate: new Date().toISOString().slice(0, 10),
            timestampMs: Date.now(),
            createdAtIso: new Date().toISOString(),
          });
        }

        await writePlatformLog({
          actor: `${provider}-webhook`,
          organization: orgName,
          event: `Processed billing webhook "${eventType}" -> ${tier} (${nextStatus})`,
          category: "billing",
          severity: isCanceled || isFailed ? "Warning" : "Info",
        });
      }

      res.status(200).json({ received: true });
    } catch (err) {
      sendHttpError(res, err);
    }
  }
);

export const tenantBilling = onRequest(
  {
    region: "us-central1",
    cors: true,
    maxInstances: 10,
    timeoutSeconds: 30,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    try {
      const user = await verifyAuthenticatedUser(req);
      const db = getAdminDb();
      const body = (req.body ?? {}) as { planId?: string };
      const planId = tierToPlanId(body.planId);
      const plan = planIdToTier(planId);
      const quotas = defaultQuotasForPlan(planId);

      const orgRef = db.collection("organizations").doc(user.uid);
      const existingSnap = await orgRef.get();
      const existing = (existingSnap.data() ?? {}) as OrgDocData;

      if (existing.status === "Suspended") {
        res.status(403).json({ error: "Organization workspace is suspended." });
        return;
      }

      const wsSnap = await db.collection("workspaces").doc(user.uid).get();
      const wsAgency = String(
        (wsSnap.data() as WorkspaceDocData | undefined)?.selectedAgency ??
          (wsSnap.data() as WorkspaceDocData | undefined)?.state?.selectedAgency ??
          "AdPilot Workspace"
      );

      await orgRef.set(
        {
          id: user.uid,
          ownerUid: user.uid,
          ownerEmail: user.email ?? existing.ownerEmail ?? "",
          name: existing.name || wsAgency,
          plan,
          planId,
          status: existing.status ?? "Active",
          seatLimit: quotas.seatLimit,
          metaAccountLimit: quotas.metaAccountLimit,
          clientLimit: quotas.clientLimit,
          renewalDate: existing.renewalDate ?? addDaysIso(30),
          billingProvider: existing.billingProvider ?? "Manual",
          updatedAtIso: new Date().toISOString(),
        },
        { merge: true }
      );

      await syncWorkspacePlanAndName({ ownerUid: user.uid, planId });
      await writePlatformLog({
        actorUid: user.uid,
        actor: user.email ?? user.uid,
        organization: existing.name || wsAgency,
        event: `Workspace self-switched plan to ${plan}`,
        category: "billing",
        severity: "Info",
      });

      res.status(200).json({
        ok: true,
        planId,
        plan,
        seatLimit: quotas.seatLimit,
        metaAccountLimit: quotas.metaAccountLimit,
        clientLimit: quotas.clientLimit,
      });
    } catch (err) {
      sendHttpError(res, err);
    }
  }
);

export const platformMaintenance = onSchedule(
  {
    schedule: "every 24 hours",
    region: "us-central1",
    timeoutSeconds: 120,
  },
  async () => {
    const db = getAdminDb();
    const todayIso = new Date().toISOString().slice(0, 10);
    const cutoff90d = Date.now() - 90 * 86_400_000;

    // 1. Mark overdue subscriptions as Past Due
    const orgsSnap = await db
      .collection("organizations")
      .where("status", "in", ["Active", "Trialing"])
      .get();
    for (const orgDoc of orgsSnap.docs) {
      const data = orgDoc.data() as OrgDocData;
      if (data.renewalDate && data.renewalDate < todayIso && data.billingProvider === "Manual") {
        await orgDoc.ref.update({
          status: "Past Due",
          updatedAtIso: new Date().toISOString(),
        });
        await writePlatformLog({
          actor: "platform-scheduler",
          organization: data.name || orgDoc.id,
          event: `Marked expired subscription (${data.renewalDate}) as Past Due`,
          category: "billing",
          severity: "Warning",
        });
      }
    }

    // 2. Prune raw telemetry & logs older than 90 days (rollups remain in platformDailyStats)
    for (const colName of ["metaApiUsageEvents", "aiUsageEvents", "platformLogs"] as const) {
      for (let i = 0; i < 5; i += 1) {
        const oldSnap = await db
          .collection(colName)
          .where("timestampMs", "<", cutoff90d)
          .limit(400)
          .get();
        if (oldSnap.empty) break;
        const batch = db.batch();
        for (const d of oldSnap.docs) batch.delete(d.ref);
        await batch.commit();
        if (oldSnap.size < 400) break;
      }
    }
  }
);

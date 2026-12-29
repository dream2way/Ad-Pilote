import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";
import type { Request } from "firebase-functions/v2/https";

export function ensureAdminApp(): void {
  if (getApps().length === 0) {
    initializeApp();
  }
}

export function getAdminDb(): Firestore {
  ensureAdminApp();
  return getFirestore();
}

export type SubscriptionTierLabel = "Starter Tier" | "Pro Tier" | "Agency Suite";
export type SubscriptionPlanId = "free" | "pro" | "agency";
export type SubscriptionStatusLabel =
  | "Active"
  | "Trialing"
  | "Past Due"
  | "Suspended"
  | "Canceled";

export interface PlatformAiConfig {
  maxQueriesPerUserPerDay: number;
  tierDailyLimits: {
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

export const DEFAULT_AI_CONFIG: PlatformAiConfig = {
  maxQueriesPerUserPerDay: 200,
  tierDailyLimits: {
    free: 25,
    pro: 200,
    agency: 1000,
  },
  maxTokensPerRequest: 4096,
  guardrailsEnabled: true,
  campaignBuilderEnabled: true,
};

export function planIdToTier(planId?: string): SubscriptionTierLabel {
  switch ((planId ?? "").toLowerCase()) {
    case "free":
    case "starter":
      return "Starter Tier";
    case "pro":
    case "growth":
      return "Pro Tier";
    default:
      return "Agency Suite";
  }
}

export function tierToPlanId(tier?: string): SubscriptionPlanId {
  const normalized = (tier ?? "").toLowerCase();
  if (normalized.includes("starter") || normalized === "free") return "free";
  if (normalized.includes("pro") || normalized.includes("growth")) return "pro";
  return "agency";
}

export function defaultQuotasForPlan(planId: SubscriptionPlanId): {
  seatLimit: number;
  metaAccountLimit: number;
  clientLimit: number;
} {
  switch (planId) {
    case "free":
      return { seatLimit: 2, metaAccountLimit: 1, clientLimit: 1 };
    case "pro":
      return { seatLimit: 10, metaAccountLimit: 5, clientLimit: 5 };
    case "agency":
    default:
      return { seatLimit: 25, metaAccountLimit: 25, clientLimit: 25 };
  }
}

export function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || "";
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
}

export async function verifyAuthenticatedUser(req: Request): Promise<DecodedIdToken> {
  ensureAdminApp();
  const idToken = extractBearerToken(req);
  if (!idToken) {
    throw Object.assign(new Error("Missing Firebase Auth token"), { statusCode: 401 });
  }
  const decoded = await getAuth().verifyIdToken(idToken, true);
  return decoded;
}

export async function requirePlatformAdmin(req: Request): Promise<DecodedIdToken> {
  const decoded = await verifyAuthenticatedUser(req);
  const db = getAdminDb();
  const adminSnap = await db.collection("platformAdmins").doc(decoded.uid).get();
  if (!adminSnap.exists || adminSnap.data()?.enabled === false) {
    throw Object.assign(new Error("Platform administrator privileges required"), {
      statusCode: 403,
    });
  }
  return decoded;
}

export async function getPlatformAiConfig(): Promise<PlatformAiConfig> {
  try {
    const snap = await getAdminDb().collection("platformSettings").doc("aiConfig").get();
    if (!snap.exists) return DEFAULT_AI_CONFIG;
    const data = snap.data() ?? {};
    const rawTierLimits =
      typeof data.tierDailyLimits === "object" && data.tierDailyLimits !== null
        ? (data.tierDailyLimits as Record<string, unknown>)
        : {};
    const fallbackDaily =
      typeof data.maxQueriesPerUserPerDay === "number" && data.maxQueriesPerUserPerDay > 0
        ? data.maxQueriesPerUserPerDay
        : DEFAULT_AI_CONFIG.maxQueriesPerUserPerDay;

    return {
      maxQueriesPerUserPerDay: fallbackDaily,
      tierDailyLimits: {
        free:
          typeof rawTierLimits.free === "number" && rawTierLimits.free > 0
            ? rawTierLimits.free
            : DEFAULT_AI_CONFIG.tierDailyLimits.free,
        pro:
          typeof rawTierLimits.pro === "number" && rawTierLimits.pro > 0
            ? rawTierLimits.pro
            : fallbackDaily,
        agency:
          typeof rawTierLimits.agency === "number" && rawTierLimits.agency > 0
            ? rawTierLimits.agency
            : DEFAULT_AI_CONFIG.tierDailyLimits.agency,
      },
      maxTokensPerRequest:
        typeof data.maxTokensPerRequest === "number" && data.maxTokensPerRequest >= 512
          ? data.maxTokensPerRequest
          : DEFAULT_AI_CONFIG.maxTokensPerRequest,
      guardrailsEnabled:
        typeof data.guardrailsEnabled === "boolean"
          ? data.guardrailsEnabled
          : DEFAULT_AI_CONFIG.guardrailsEnabled,
      campaignBuilderEnabled:
        typeof data.campaignBuilderEnabled === "boolean"
          ? data.campaignBuilderEnabled
          : DEFAULT_AI_CONFIG.campaignBuilderEnabled,
      updatedAt: typeof data.updatedAtIso === "string" ? data.updatedAtIso : undefined,
      updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : undefined,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export async function getUserPlanId(uid: string, email?: string): Promise<SubscriptionPlanId> {
  try {
    const db = getAdminDb();
    const orgSnap = await db.collection("organizations").doc(uid).get();
    if (orgSnap.exists) {
      const d = orgSnap.data() ?? {};
      if (typeof d.planId === "string") return tierToPlanId(d.planId);
      if (typeof d.plan === "string") return tierToPlanId(d.plan);
    }
    if (email) {
      const byEmailSnap = await db
        .collection("organizations")
        .where("ownerEmail", "==", email.toLowerCase())
        .limit(1)
        .get();
      if (!byEmailSnap.empty) {
        const d = byEmailSnap.docs[0].data() ?? {};
        if (typeof d.planId === "string") return tierToPlanId(d.planId);
        if (typeof d.plan === "string") return tierToPlanId(d.plan);
      }
    }
    const wsSnap = await db.collection("workspaces").doc(uid).get();
    if (wsSnap.exists) {
      const wsPlan = (wsSnap.data()?.state as { subscriptionPlan?: string } | undefined)
        ?.subscriptionPlan;
      if (wsPlan) return tierToPlanId(wsPlan);
    }
    return "agency";
  } catch {
    return "agency";
  }
}

export async function writePlatformLog(params: {
  actorUid?: string;
  actor: string;
  organization: string;
  event: string;
  category?: "admin" | "auth" | "billing" | "ai" | "meta_api" | "system";
  severity?: "Info" | "Warning" | "Critical";
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const nowIso = new Date().toISOString();
    await getAdminDb().collection("platformLogs").add({
      actorUid: params.actorUid ?? "",
      actor: params.actor,
      organization: params.organization,
      event: params.event,
      category: params.category ?? "admin",
      severity: params.severity ?? "Info",
      metadata: params.metadata ?? {},
      timestampIso: nowIso,
      timestampMs: Date.now(),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.warn("Failed to write platform log:", err);
  }
}

export async function recordAiUsageEvent(params: {
  uid: string;
  email: string;
  mode: "chat" | "campaign_builder" | "automated_audit";
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: "ok" | "blocked" | "error";
  blockedReason?: string;
}): Promise<void> {
  try {
    // Gemini 2.5 Flash reference pricing ($0.15 / 1M input, $0.60 / 1M output)
    const estimatedCostUsd =
      Math.round(
        ((params.promptTokens * 0.15 + params.completionTokens * 0.6) / 1_000_000) * 1_000_000
      ) / 1_000_000;
    const now = new Date();
    const dayKey = now.toISOString().slice(0, 10);

    const db = getAdminDb();
    const dateLabel = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    await Promise.all([
      db.collection("aiUsageEvents").add({
        uid: params.uid,
        email: params.email,
        mode: params.mode,
        model: params.model,
        promptTokens: params.promptTokens,
        completionTokens: params.completionTokens,
        totalTokens: params.totalTokens,
        estimatedCostUsd,
        latencyMs: params.latencyMs,
        status: params.status,
        blockedReason: params.blockedReason ?? null,
        dayKey,
        timestampIso: now.toISOString(),
        timestampMs: now.getTime(),
        createdAt: FieldValue.serverTimestamp(),
      }),
      db
        .collection("platformDailyStats")
        .doc(dayKey)
        .set(
          {
            isoDate: dayKey,
            date: dateLabel,
            aiQueries: FieldValue.increment(params.mode === "automated_audit" ? 0 : 1),
            aiAudits: FieldValue.increment(params.mode === "automated_audit" ? 1 : 0),
            aiBlocks: FieldValue.increment(params.status === "blocked" ? 1 : 0),
            errors: FieldValue.increment(params.status !== "ok" ? 1 : 0),
            aiTokens: FieldValue.increment(params.totalTokens),
            estimatedCostUsd: FieldValue.increment(estimatedCostUsd),
            updatedAtMs: now.getTime(),
          },
          { merge: true }
        ),
    ]);
  } catch (err) {
    console.warn("Failed to record AI usage event:", err);
  }
}

export async function incrementDailyApiRollup(params: {
  dayKey: string;
  calls: number;
  errors: number;
}): Promise<void> {
  try {
    const dt = new Date(`${params.dayKey}T12:00:00Z`);
    const dateLabel = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    await getAdminDb()
      .collection("platformDailyStats")
      .doc(params.dayKey)
      .set(
        {
          isoDate: params.dayKey,
          date: dateLabel,
          apiCalls: FieldValue.increment(params.calls),
          errors: FieldValue.increment(params.errors),
          updatedAtMs: Date.now(),
        },
        { merge: true }
      );
  } catch (err) {
    console.warn("Failed to increment API daily rollup:", err);
  }
}

import { getFirebaseServices, isFirebaseConfigured } from "@/lib/firebase/config";

export interface MetaApiTelemetryEvent {
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  isError: boolean;
  errorMessage?: string;
  appUsagePct?: number | null;
  timestampMs: number;
}

const LOCAL_META_TELEMETRY_KEY = "adpilote_meta_telemetry_v1";
const LOCAL_AI_AUDIT_KEY = "adpilote_ai_audit_telemetry_v1";
const MAX_LOCAL_EVENTS = 250;

let pendingMetaQueue: MetaApiTelemetryEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function sanitizeEndpointPath(rawUrlOrPath: string): string {
  const withoutOrigin = rawUrlOrPath
    .replace(/^https:\/\/graph\.facebook\.com\/v\d+\.\d+\//i, "")
    .split("?")[0]
    .trim();
  // Collapse numeric/act_ IDs so endpoint grouping stays clean
  return withoutOrigin
    .replace(/\bact_\d+\b/g, "act_{id}")
    .replace(/\b\d{6,}\b/g, "{id}")
    .slice(0, 120);
}

export function parseMetaUsageHeaders(headers: Headers): number | null {
  const candidates: number[] = [];

  const appUsageRaw = headers.get("x-app-usage");
  if (appUsageRaw) {
    try {
      const parsed = JSON.parse(appUsageRaw) as {
        call_count?: number;
        total_cputime?: number;
        total_time?: number;
      };
      for (const val of [parsed.call_count, parsed.total_cputime, parsed.total_time]) {
        if (typeof val === "number" && Number.isFinite(val)) candidates.push(val);
      }
    } catch {
      // Ignore malformed header
    }
  }

  const bucUsageRaw = headers.get("x-business-use-case-usage");
  if (bucUsageRaw) {
    try {
      const parsed = JSON.parse(bucUsageRaw) as Record<
        string,
        Array<{ call_count?: number; total_cputime?: number; total_time?: number }>
      >;
      for (const entries of Object.values(parsed)) {
        if (!Array.isArray(entries)) continue;
        for (const item of entries) {
          for (const val of [item.call_count, item.total_cputime, item.total_time]) {
            if (typeof val === "number" && Number.isFinite(val)) candidates.push(val);
          }
        }
      }
    } catch {
      // Ignore malformed header
    }
  }

  return candidates.length > 0 ? Math.min(100, Math.max(...candidates)) : null;
}

function appendLocalMetaEvent(event: MetaApiTelemetryEvent): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(LOCAL_META_TELEMETRY_KEY);
    const prev = raw ? (JSON.parse(raw) as MetaApiTelemetryEvent[]) : [];
    const next = [event, ...prev].slice(0, MAX_LOCAL_EVENTS);
    window.localStorage.setItem(LOCAL_META_TELEMETRY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

export function getLocalMetaTelemetry(): MetaApiTelemetryEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_META_TELEMETRY_KEY);
    const parsed = raw ? (JSON.parse(raw) as MetaApiTelemetryEvent[]) : [];
    const cutoff = Date.now() - 24 * 3_600_000;
    return parsed.filter((e) => e.timestampMs >= cutoff);
  } catch {
    return [];
  }
}

async function flushMetaTelemetryQueue(): Promise<void> {
  if (pendingMetaQueue.length === 0) return;
  if (!isFirebaseConfigured()) {
    pendingMetaQueue = [];
    return;
  }

  const services = getFirebaseServices();
  const currentUser = services?.auth.currentUser;
  if (!currentUser) {
    pendingMetaQueue = [];
    return;
  }

  const batch = pendingMetaQueue.slice(0, 25);
  pendingMetaQueue = pendingMetaQueue.slice(25);

  try {
    const idToken = await currentUser.getIdToken();
    const endpoint =
      process.env.NEXT_PUBLIC_TELEMETRY_URL?.trim() || "/api/telemetry";
    await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ type: "meta_api_batch", events: batch }),
    });
  } catch {
    // Telemetry is best-effort and must never break user flows
  }
}

export function recordMetaApiCall(params: {
  urlOrPath: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  isError: boolean;
  errorMessage?: string;
  headers?: Headers;
}): void {
  const event: MetaApiTelemetryEvent = {
    endpoint: sanitizeEndpointPath(params.urlOrPath),
    method: params.method.toUpperCase(),
    statusCode: params.statusCode,
    latencyMs: Math.max(1, Math.round(params.latencyMs)),
    isError: params.isError,
    errorMessage: params.errorMessage,
    appUsagePct: params.headers ? parseMetaUsageHeaders(params.headers) : null,
    timestampMs: Date.now(),
  };

  appendLocalMetaEvent(event);

  if (typeof window === "undefined" || !isFirebaseConfigured()) return;
  pendingMetaQueue.push(event);
  if (pendingMetaQueue.length >= 10) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    void flushMetaTelemetryQueue();
  } else if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flushMetaTelemetryQueue();
    }, 1500);
  }
}

export async function recordAutomatedAuditRun(campaignsCount: number, latencyMs: number): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LOCAL_AI_AUDIT_KEY);
      const prev = raw ? (JSON.parse(raw) as Array<{ timestampMs: number; latencyMs: number; campaignsCount: number }>) : [];
      const next = [{ timestampMs: Date.now(), latencyMs, campaignsCount }, ...prev].slice(0, 100);
      window.localStorage.setItem(LOCAL_AI_AUDIT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  if (!isFirebaseConfigured()) return;
  const currentUser = getFirebaseServices()?.auth.currentUser;
  if (!currentUser) return;

  try {
    const idToken = await currentUser.getIdToken();
    const endpoint = process.env.NEXT_PUBLIC_TELEMETRY_URL?.trim() || "/api/telemetry";
    await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        type: "ai_audit",
        audit: { campaignsCount, latencyMs, model: "adpilot-diagnostics-v1" },
      }),
    });
  } catch {
    // Non-blocking
  }
}

export function getLocalAiAuditRuns(): Array<{
  timestampMs: number;
  latencyMs: number;
  campaignsCount: number;
}> {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_AI_AUDIT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

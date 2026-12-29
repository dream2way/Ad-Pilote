import { createHmac, timingSafeEqual } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import {
  getAdminDb,
  verifyAuthenticatedUser,
  writePlatformLog,
} from "./shared";

const META_GRAPH_VERSION = "v21.0";

interface MetaWebhookChangeValue {
  leadgen_id?: string;
  page_id?: string;
  form_id?: string;
  ad_id?: string;
  adgroup_id?: string;
  created_time?: number;
  sender?: { id?: string };
  message?: { text?: string };
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: MetaWebhookChangeValue;
    }>;
  }>;
  test?: boolean;
  uid?: string;
  name?: string;
  email?: string;
  phone?: string;
  campaignName?: string;
  clientName?: string;
  pageId?: string;
}

interface WorkspaceWhatsAppAlerts {
  enabled?: boolean;
  provider?: "meta_cloud" | "webhook";
  phoneNumberId?: string;
  accessToken?: string;
  templateName?: string;
  templateLanguage?: string;
  webhookUrl?: string;
  recipientPhone?: string;
  notifyEveryNLeads?: number;
  includeLeadDetails?: boolean;
}

interface WorkspacePageRef {
  id?: string;
  name?: string;
  accessToken?: string;
}

interface WorkspaceClientRef {
  id?: string;
  name?: string;
  phone?: string;
  hidden?: boolean;
}

interface WorkspaceAdAccountRef {
  id?: string;
  clientId?: string;
  assets?: Array<{ identifier?: string }>;
}

interface WorkspaceDocState {
  clients?: WorkspaceClientRef[];
  adAccounts?: WorkspaceAdAccountRef[];
  leads?: Array<Record<string, unknown>>;
  integrationSettings?: {
    metaAccessToken?: string;
    metaPages?: WorkspacePageRef[];
    whatsappAlerts?: WorkspaceWhatsAppAlerts;
  };
}

interface LeadFieldEntry {
  name?: string;
  values?: string[];
}

function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  // Default 10-digit Indian mobile numbers to 91 country code if none given
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function extractLeadFields(fieldData?: LeadFieldEntry[]): {
  name: string;
  phone: string;
  email: string;
  summaryNotes: string;
} {
  let name = "";
  let phone = "";
  let email = "";
  const extra: string[] = [];

  for (const field of fieldData ?? []) {
    const key = (field.name ?? "").toLowerCase();
    const val = (field.values ?? []).filter(Boolean).join(", ").trim();
    if (!val) continue;
    if (!name && (key.includes("full_name") || key === "name" || key.includes("first_name"))) {
      name = val;
    } else if (!phone && (key.includes("phone") || key.includes("mobile") || key.includes("contact"))) {
      phone = val;
    } else if (!email && key.includes("email")) {
      email = val;
    } else {
      extra.push(`${field.name}: ${val}`);
    }
  }

  return { name, phone, email, summaryNotes: extra.join(" | ") };
}

async function fetchMetaLeadDetails(
  leadgenId: string,
  token: string
): Promise<{
  name: string;
  phone: string;
  email: string;
  campaignName: string;
  summaryNotes: string;
} | null> {
  if (!token || !leadgenId || leadgenId.startsWith("wh-") || leadgenId.startsWith("lead-wh-")) {
    return null;
  }
  try {
    const resp = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(leadgenId)}?fields=created_time,field_data,ad_name,campaign_name,form_id`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      field_data?: LeadFieldEntry[];
      campaign_name?: string;
      ad_name?: string;
    };
    const parsed = extractLeadFields(json.field_data);
    return {
      ...parsed,
      campaignName: json.campaign_name?.trim() || json.ad_name?.trim() || "",
    };
  } catch {
    return null;
  }
}

function buildWhatsAppMessageText(params: {
  clientName: string;
  totalLeads: number;
  leadName?: string;
  leadPhone?: string;
  campaignName?: string;
  includeLeadDetails?: boolean;
}): string {
  const lines = [
    `Hi ${params.clientName},`,
    `Your ${params.campaignName || "Meta Lead"} campaign has received ${params.totalLeads} lead${params.totalLeads === 1 ? "" : "s"} so far.`,
  ];
  if (params.includeLeadDetails !== false && (params.leadName || params.leadPhone)) {
    lines.push(
      `Latest Lead (#${params.totalLeads}):`,
      `Name: ${params.leadName || "N/A"}`,
      `Phone: ${params.leadPhone || "N/A"}`
    );
  }
  return lines.join("\n");
}

async function dispatchWhatsAppAlert(params: {
  config: WorkspaceWhatsAppAlerts;
  fallbackMetaToken?: string;
  recipientPhone: string;
  clientName: string;
  totalLeads: number;
  leadName?: string;
  leadPhone?: string;
  leadEmail?: string;
  campaignName?: string;
}): Promise<{ sent: boolean; provider: string; reason?: string }> {
  const toDigits = normalizeWhatsAppPhone(params.recipientPhone);
  if (!toDigits) {
    return { sent: false, provider: params.config.provider ?? "meta_cloud", reason: "No client WhatsApp phone number configured." };
  }

  const messageText = buildWhatsAppMessageText({
    clientName: params.clientName,
    totalLeads: params.totalLeads,
    leadName: params.leadName,
    leadPhone: params.leadPhone,
    campaignName: params.campaignName,
    includeLeadDetails: params.config.includeLeadDetails,
  });

  const provider = params.config.provider === "webhook" ? "webhook" : "meta_cloud";

  if (provider === "webhook") {
    const webhookUrl = params.config.webhookUrl?.trim() || process.env.WHATSAPP_WEBHOOK_URL?.trim();
    if (!webhookUrl) {
      return { sent: false, provider: "webhook", reason: "No WhatsApp provider webhook URL configured." };
    }
    const resp = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        to: toDigits,
        clientName: params.clientName,
        totalLeads: params.totalLeads,
        leadName: params.leadName ?? "",
        leadPhone: params.leadPhone ?? "",
        leadEmail: params.leadEmail ?? "",
        campaignName: params.campaignName ?? "",
        message: messageText,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      return { sent: false, provider: "webhook", reason: `Webhook returned ${resp.status}${errText ? `: ${errText.slice(0, 120)}` : ""}` };
    }
    return { sent: true, provider: "webhook" };
  }

  const phoneNumberId =
    params.config.phoneNumberId?.trim() || process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "";
  const accessToken =
    params.config.accessToken?.trim() ||
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() ||
    params.fallbackMetaToken?.trim() ||
    "";

  if (!phoneNumberId || !accessToken) {
    return {
      sent: false,
      provider: "meta_cloud",
      reason: "WhatsApp Cloud API Phone Number ID or Access Token is not configured.",
    };
  }

  const templateName = params.config.templateName?.trim();
  const payload = templateName
    ? {
        messaging_product: "whatsapp",
        to: toDigits,
        type: "template",
        template: {
          name: templateName,
          language: { code: params.config.templateLanguage?.trim() || "en" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: params.clientName || "Client" },
                { type: "text", text: String(params.totalLeads) },
                { type: "text", text: params.leadName || "New Lead" },
                { type: "text", text: params.leadPhone || "N/A" },
                { type: "text", text: params.campaignName || "Meta Instant Form" },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to: toDigits,
        type: "text",
        text: { body: messageText },
      };

  const resp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify(payload),
    }
  );
  const json = (await resp.json().catch(() => ({}))) as {
    error?: { message?: string };
  };
  if (!resp.ok || json.error) {
    return {
      sent: false,
      provider: "meta_cloud",
      reason: json.error?.message || `WhatsApp Cloud API error (${resp.status})`,
    };
  }
  return { sent: true, provider: "meta_cloud" };
}

function verifyMetaHubSignature(rawBody: Buffer | undefined, headerSig: string | undefined): boolean {
  const secret = process.env.META_APP_SECRET?.trim();
  if (!secret) return true;
  if (!rawBody || !headerSig || !headerSig.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const a = Buffer.from(headerSig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export const metaLeadWebhook = onRequest(
  {
    region: "us-central1",
    cors: true,
    maxInstances: 10,
    timeoutSeconds: 30,
  },
  async (req, res) => {
    const db = getAdminDb();

    if (req.method === "GET") {
      const mode = String(req.query["hub.mode"] ?? "");
      const token = String(req.query["hub.verify_token"] ?? "");
      const challenge = String(req.query["hub.challenge"] ?? "");
      const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() || "adpilote_meta_verify";

      if (mode === "subscribe" && token === expectedToken) {
        res.status(200).send(challenge);
        return;
      }
      res.status(403).json({ error: "Webhook verification token mismatch" });
      return;
    }

    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const sigHeader = req.get("x-hub-signature-256");
    if (!verifyMetaHubSignature(req.rawBody, sigHeader)) {
      res.status(401).json({ error: "Invalid X-Hub-Signature-256 signature" });
      return;
    }

    const body = (req.body ?? {}) as MetaWebhookPayload;
    const queryUid = typeof req.query.uid === "string" ? req.query.uid.trim() : "";
    const targetUid = queryUid || (typeof body.uid === "string" ? body.uid.trim() : "");

    const capturedEvents: Array<{
      id: string;
      name: string;
      email: string;
      phone: string;
      pageId: string;
      leadgenId: string;
      campaignName: string;
      summaryNotes?: string;
      source: "FB Instant Form" | "IG Lead Ad";
      receivedAtIso: string;
    }> = [];

    const nowIso = new Date().toISOString();

    if (Array.isArray(body.entry) && body.entry.length > 0) {
      for (const entry of body.entry) {
        const entryPageId = String(entry.id ?? "");
        for (const change of entry.changes ?? []) {
          if (change.field !== "leadgen" && change.field !== "page_messaging") continue;
          const val = change.value ?? {};
          const leadgenId = String(val.leadgen_id ?? `wh-${Date.now()}`);
          capturedEvents.push({
            id: `lead-wh-${leadgenId}`,
            name:
              change.field === "page_messaging"
                ? `Meta Messenger Lead (${val.sender?.id ?? "user"})`
                : `Meta Webhook Lead #${leadgenId.slice(-5)}`,
            email: "",
            phone: "",
            pageId: String(val.page_id ?? entryPageId),
            leadgenId,
            campaignName: val.form_id ? `Form ${val.form_id}` : "Meta Instant Form",
            source: "FB Instant Form",
            receivedAtIso: nowIso,
          });
        }
      }
    } else if (body.name || body.test) {
      const leadId = `lead-wh-${Date.now()}`;
      capturedEvents.push({
        id: leadId,
        name: String(body.name || `Webhook Lead #${String(Date.now()).slice(-4)}`),
        email: String(body.email ?? ""),
        phone: String(body.phone ?? ""),
        pageId: String(body.pageId ?? ""),
        leadgenId: leadId,
        campaignName: String(body.campaignName ?? "Meta Instant Form"),
        source: "FB Instant Form",
        receivedAtIso: nowIso,
      });
    }

    let appendedToWorkspace = false;
    let whatsappStatus: { sent: boolean; provider: string; reason?: string } | null = null;

    if (targetUid && capturedEvents.length > 0) {
      const wsRef = db.collection("workspaces").doc(targetUid);
      const wsSnap = await wsRef.get();
      if (wsSnap.exists) {
        const wsData = (wsSnap.data() ?? {}) as { state?: WorkspaceDocState };
        const settings = wsData.state?.integrationSettings;
        const metaPages = settings?.metaPages ?? [];
        const fallbackToken = settings?.metaAccessToken?.trim() ?? "";

        // Enrich real leadgen events with actual Name, Phone, Email from Meta Graph API
        for (const evt of capturedEvents) {
          const matchedPage = metaPages.find((p) => p.id === evt.pageId);
          const token = matchedPage?.accessToken?.trim() || fallbackToken;
          const details = await fetchMetaLeadDetails(evt.leadgenId, token);
          if (details) {
            if (details.name) evt.name = details.name;
            if (details.phone) evt.phone = details.phone;
            if (details.email) evt.email = details.email;
            if (details.campaignName) evt.campaignName = details.campaignName;
            if (details.summaryNotes) evt.summaryNotes = details.summaryNotes;
          }
        }

        const clients = wsData.state?.clients ?? [];
        const adAccounts = wsData.state?.adAccounts ?? [];
        const firstPageId = capturedEvents[0]?.pageId;
        const matchedAccount = firstPageId
          ? adAccounts.find((a) => a.assets?.some((ast) => ast.identifier === firstPageId))
          : undefined;
        const matchedClient =
          (matchedAccount
            ? clients.find((c) => c.id === matchedAccount.clientId && !c.hidden)
            : undefined) ?? clients.find((c) => !c.hidden);

        const existingLeads = Array.isArray(wsData.state?.leads) ? wsData.state.leads : [];
        const existingIds = new Set(
          existingLeads.map((l) => String((l as { id?: unknown }).id ?? ""))
        );
        const freshEvents = capturedEvents.filter((evt) => !existingIds.has(evt.id));
        const newLeadDocs = freshEvents.map((evt) => ({
          id: evt.id,
          name: evt.name,
          phone: evt.phone,
          email: evt.email,
          source: evt.source,
          clientId: String(matchedClient?.id ?? "default"),
          clientName: String(matchedClient?.name ?? "Meta Webhook"),
          campaignName: evt.campaignName,
          adName: evt.leadgenId,
          assignedTo: "Unassigned",
          status: "New",
          estimatedValue: 0,
          capturedAgo: "Just now",
          followUpDate: new Date().toISOString().slice(0, 10),
          activities: [
            {
              id: `act-${Date.now()}`,
              timestamp: nowIso,
              text: `Captured live via Meta Webhook (${evt.leadgenId})${evt.summaryNotes ? ` · ${evt.summaryNotes}` : ""}`,
            },
          ],
        }));

        const updatedLeads = [...newLeadDocs, ...existingLeads];
        if (newLeadDocs.length > 0) {
          await wsRef.update({
            "state.leads": updatedLeads,
            updatedAt: FieldValue.serverTimestamp(),
          });
          appendedToWorkspace = true;
        }

        const waConfig = settings?.whatsappAlerts;
        if (waConfig?.enabled && freshEvents.length > 0) {
          const clientId = String(matchedClient?.id ?? "default");
          const clientLeadsTotal = updatedLeads.filter(
            (l) => String((l as { clientId?: unknown }).clientId ?? "") === clientId
          ).length;
          const everyN = Math.max(1, Number(waConfig.notifyEveryNLeads ?? 1) || 1);
          const shouldNotify =
            everyN <= 1 ||
            clientLeadsTotal % everyN === 0 ||
            Math.floor((clientLeadsTotal - freshEvents.length) / everyN) <
              Math.floor(clientLeadsTotal / everyN);

          if (shouldNotify) {
            const latestEvt = freshEvents[0];
            const recipientPhone =
              waConfig.recipientPhone?.trim() || matchedClient?.phone?.trim() || "";
            whatsappStatus = await dispatchWhatsAppAlert({
              config: waConfig,
              fallbackMetaToken: fallbackToken,
              recipientPhone,
              clientName: matchedClient?.name ?? "Client",
              totalLeads: clientLeadsTotal,
              leadName: latestEvt.name,
              leadPhone: latestEvt.phone,
              leadEmail: latestEvt.email,
              campaignName: latestEvt.campaignName,
            }).catch((err) => ({
              sent: false,
              provider: waConfig.provider ?? "meta_cloud",
              reason: err instanceof Error ? err.message : "WhatsApp dispatch failed",
            }));
          }
        }
      }
    }

    for (const evt of capturedEvents) {
      await db.collection("metaWebhookLeads").doc(evt.id).set({
        ...evt,
        uid: targetUid || null,
        timestampMs: Date.now(),
      });
    }

    await writePlatformLog({
      actor: "meta-webhook",
      actorUid: targetUid || undefined,
      organization: targetUid || "Meta Webhook",
      event: `Processed ${capturedEvents.length} Meta webhook lead event(s)${appendedToWorkspace ? " -> workspace CRM" : ""}${whatsappStatus ? ` · WhatsApp: ${whatsappStatus.sent ? "sent" : whatsappStatus.reason}` : ""}`,
      category: "meta_api",
      severity: whatsappStatus && !whatsappStatus.sent ? "Warning" : "Info",
    });

    res.status(200).json({
      ok: true,
      received: capturedEvents.length,
      appendedToWorkspace,
      whatsappStatus,
    });
  }
);

export const sendWhatsAppNotification = onRequest(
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
      const body = (req.body ?? {}) as {
        recipientPhone?: string;
        clientName?: string;
        totalLeads?: number;
        leadName?: string;
        leadPhone?: string;
        leadEmail?: string;
        campaignName?: string;
        configOverride?: WorkspaceWhatsAppAlerts;
      };

      const wsSnap = await getAdminDb().collection("workspaces").doc(user.uid).get();
      const wsData = (wsSnap.data() ?? {}) as { state?: WorkspaceDocState };
      const settings = wsData.state?.integrationSettings;
      const waConfig: WorkspaceWhatsAppAlerts = {
        ...(settings?.whatsappAlerts ?? {}),
        ...(body.configOverride ?? {}),
      };

      const recipientPhone =
        body.recipientPhone?.trim() ||
        waConfig.recipientPhone?.trim() ||
        wsData.state?.clients?.find((c) => !c.hidden)?.phone?.trim() ||
        "";

      const result = await dispatchWhatsAppAlert({
        config: waConfig,
        fallbackMetaToken: settings?.metaAccessToken,
        recipientPhone,
        clientName: body.clientName?.trim() || "Client",
        totalLeads: Math.max(0, Number(body.totalLeads ?? 0) || 0),
        leadName: body.leadName?.trim(),
        leadPhone: body.leadPhone?.trim(),
        leadEmail: body.leadEmail?.trim(),
        campaignName: body.campaignName?.trim() || "Meta Lead Form",
      });

      await writePlatformLog({
        actorUid: user.uid,
        actor: user.email || user.uid,
        organization: user.email || "Workspace",
        event: result.sent
          ? `Sent WhatsApp lead alert (${body.totalLeads ?? 0} leads) to ${recipientPhone} via ${result.provider}`
          : `WhatsApp alert skipped/failed (${result.reason ?? "unconfigured"})`,
        category: "meta_api",
        severity: result.sent ? "Info" : "Warning",
      });

      res.status(200).json(result);
    } catch (err) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? Number((err as { statusCode: number }).statusCode) || 500
          : 500;
      res.status(statusCode).json({
        sent: false,
        error: err instanceof Error ? err.message : "WhatsApp request failed",
      });
    }
  }
);

export const sendWorkspaceEmail = onRequest(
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
      const body = (req.body ?? {}) as {
        to?: string;
        subject?: string;
        text?: string;
        html?: string;
        category?: string;
      };

      const to = String(body.to ?? "").trim();
      const subject = String(body.subject ?? "").trim();
      const text = String(body.text ?? "").trim();
      if (!to || !to.includes("@") || !subject) {
        res.status(400).json({ error: "Valid recipient email (to) and subject are required" });
        return;
      }

      const resendKey = process.env.RESEND_API_KEY?.trim();
      const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
      const fromEmail = process.env.EMAIL_FROM?.trim() || "AdPilot(e) <noreply@adpilote.app>";
      const rawCat = String(body.category ?? "");
      const logCategory: "admin" | "auth" | "billing" | "ai" | "meta_api" | "system" =
        rawCat === "admin" ||
        rawCat === "auth" ||
        rawCat === "billing" ||
        rawCat === "ai" ||
        rawCat === "meta_api"
          ? rawCat
          : "system";

      if (resendKey) {
        const resp = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [to],
            subject,
            text: text || subject,
            ...(body.html ? { html: body.html } : {}),
          }),
        });
        const respJson = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
        if (!resp.ok) {
          res.status(502).json({ error: respJson.message || `Resend failed (${resp.status})` });
          return;
        }
        await writePlatformLog({
          actorUid: user.uid,
          actor: user.email || user.uid,
          organization: user.email || "Workspace",
          event: `Delivered email "${subject}" to ${to} via Resend (${respJson.id ?? "ok"})`,
          category: logCategory,
          severity: "Info",
        });
        res.status(200).json({ sent: true, provider: "resend", id: respJson.id });
        return;
      }

      if (webhookUrl) {
        const resp = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromEmail,
            to,
            subject,
            text: text || subject,
            html: body.html,
            senderUid: user.uid,
            senderEmail: user.email ?? "",
          }),
        });
        if (!resp.ok) {
          res.status(502).json({ error: `Email webhook failed (${resp.status})` });
          return;
        }
        await writePlatformLog({
          actorUid: user.uid,
          actor: user.email || user.uid,
          organization: user.email || "Workspace",
          event: `Dispatched email "${subject}" to ${to} via email webhook`,
          category: logCategory,
          severity: "Info",
        });
        res.status(200).json({ sent: true, provider: "webhook" });
        return;
      }

      await writePlatformLog({
        actorUid: user.uid,
        actor: user.email || user.uid,
        organization: user.email || "Workspace",
        event: `Requested email "${subject}" to ${to} (client mailto fallback — no server SMTP/Resend key)`,
        category: logCategory,
        severity: "Info",
      });
      res.status(200).json({
        sent: false,
        fallback: "mailto",
        reason: "No RESEND_API_KEY or EMAIL_WEBHOOK_URL configured on Cloud Functions.",
      });
    } catch (err) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? Number((err as { statusCode: number }).statusCode) || 500
          : 500;
      const message = err instanceof Error ? err.message : "Email request failed";
      res.status(statusCode).json({ error: message });
    }
  }
);

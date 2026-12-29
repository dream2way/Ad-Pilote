import { createHmac, timingSafeEqual } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import {
  getAdminDb,
  verifyAuthenticatedUser,
  writePlatformLog,
} from "./shared";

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

    for (const evt of capturedEvents) {
      await db.collection("metaWebhookLeads").doc(evt.id).set({
        ...evt,
        uid: targetUid || null,
        timestampMs: Date.now(),
      });
    }

    let appendedToWorkspace = false;
    if (targetUid && capturedEvents.length > 0) {
      const wsRef = db.collection("workspaces").doc(targetUid);
      const wsSnap = await wsRef.get();
      if (wsSnap.exists) {
        const wsData = (wsSnap.data() ?? {}) as {
          state?: {
            clients?: Array<{ id?: string; name?: string; hidden?: boolean }>;
            leads?: Array<Record<string, unknown>>;
          };
        };
        const firstClient = (wsData.state?.clients ?? []).find((c) => !c.hidden);
        const existingLeads = Array.isArray(wsData.state?.leads) ? wsData.state.leads : [];
        const newLeadDocs = capturedEvents.map((evt) => ({
          id: evt.id,
          name: evt.name,
          phone: evt.phone,
          email: evt.email,
          source: evt.source,
          clientId: String(firstClient?.id ?? "default"),
          clientName: String(firstClient?.name ?? "Meta Webhook"),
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
              text: `Captured live via Meta Webhook (${evt.leadgenId})`,
            },
          ],
        }));

        await wsRef.update({
          "state.leads": [...newLeadDocs, ...existingLeads],
          updatedAt: FieldValue.serverTimestamp(),
        });
        appendedToWorkspace = true;
      }
    }

    await writePlatformLog({
      actor: "meta-webhook",
      actorUid: targetUid || undefined,
      organization: targetUid || "Meta Webhook",
      event: `Processed ${capturedEvents.length} Meta webhook lead event(s)${appendedToWorkspace ? " -> workspace CRM" : ""}`,
      category: "meta_api",
      severity: "Info",
    });

    res.status(200).json({
      ok: true,
      received: capturedEvents.length,
      appendedToWorkspace,
    });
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

import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import {
  ensureAdminApp,
  getAdminDb,
  getPlatformAiConfig,
  getUserPlanId,
  recordAiUsageEvent,
  verifyAuthenticatedUser,
  writePlatformLog,
} from "./shared";

export {
  billingWebhook,
  platformAdmin,
  platformMaintenance,
  telemetryIngest,
  tenantBilling,
} from "./admin";
export {
  metaLeadWebhook,
  sendWhatsAppNotification,
  sendWorkspaceEmail,
} from "./webhooks";

ensureAdminApp();

const geminiApiKey = defineSecret("GEMINI_API_KEY");

interface ChatHistoryItem {
  sender: "user" | "assistant";
  content: string;
}

interface MediaFrameInput {
  mimeType: string;
  data: string;
}

interface AnalystRequestBody {
  mode?: "chat" | "campaign_builder";
  prompt?: string;
  history?: ChatHistoryItem[];
  workspaceContext?: unknown;
  campaignBrief?: unknown;
  mediaFrames?: MediaFrameInput[];
}

interface GeminiStructuredResponse {
  reply: string;
  recommendation?: {
    estimateText: string;
    actionLabel: string;
    campaignId?: string;
    actionType?: "update_budget" | "pause_campaign" | "resume_campaign";
    suggestedDailyBudget?: number;
  } | null;
  blueprint?: unknown;
}

export const aiAnalyst = onRequest(
  {
    region: "us-central1",
    cors: true,
    secrets: [geminiApiKey],
    maxInstances: 10,
    timeoutSeconds: 120,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const startedAt = Date.now();
    let callerUid = "";
    let callerEmail = "";
    try {
      const decoded = await verifyAuthenticatedUser(req);
      callerUid = decoded.uid;
      callerEmail = decoded.email ?? "";
    } catch (authErr) {
      const status =
        typeof authErr === "object" && authErr !== null && "statusCode" in authErr
          ? Number((authErr as { statusCode: number }).statusCode) || 401
          : 401;
      res.status(status).json({ error: "Invalid, disabled, or missing Firebase Auth token" });
      return;
    }

    const body = (req.body ?? {}) as AnalystRequestBody;
    const mode = body.mode === "campaign_builder" ? "campaign_builder" : "chat";
    const prompt = (body.prompt ?? "").trim();
    if (mode === "chat" && !prompt) {
      res.status(400).json({ error: "Prompt is required" });
      return;
    }
    if (mode === "campaign_builder" && !body.campaignBrief) {
      res.status(400).json({ error: "campaignBrief is required in campaign_builder mode" });
      return;
    }

    const aiConfig = await getPlatformAiConfig();
    if (mode === "campaign_builder" && !aiConfig.campaignBuilderEnabled) {
      await recordAiUsageEvent({
        uid: callerUid,
        email: callerEmail,
        mode,
        model: "policy-guardrail",
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: "blocked",
        blockedReason: "campaign_builder_disabled",
      });
      res.status(403).json({ error: "Campaign builder AI is currently disabled by platform administrator" });
      return;
    }

    const callerPlan = await getUserPlanId(callerUid, callerEmail);
    const effectiveDailyLimit =
      aiConfig.tierDailyLimits?.[callerPlan] ?? aiConfig.maxQueriesPerUserPerDay;

    const todayKey = new Date().toISOString().slice(0, 10);
    const dailyUsageSnap = await getAdminDb()
      .collection("aiUsageEvents")
      .where("uid", "==", callerUid)
      .where("dayKey", "==", todayKey)
      .get()
      .catch(() => null);
    const successfulCountToday = dailyUsageSnap
      ? dailyUsageSnap.docs.filter((d) => d.data()?.status === "ok").length
      : 0;
    if (successfulCountToday >= effectiveDailyLimit) {
      await recordAiUsageEvent({
        uid: callerUid,
        email: callerEmail,
        mode,
        model: "rate-limiter",
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: "blocked",
        blockedReason: `daily_rate_limit_${callerPlan}`,
      });
      await writePlatformLog({
        actorUid: callerUid,
        actor: callerEmail || callerUid,
        organization: "AI Analyst",
        event: `Daily AI rate limit reached on ${callerPlan} tier (${effectiveDailyLimit} queries/day)`,
        category: "ai",
        severity: "Warning",
      });
      res.status(429).json({ error: `Daily AI query quota (${effectiveDailyLimit}/day on ${callerPlan}) reached.` });
      return;
    }

    const apiKey = geminiApiKey.value();
    if (!apiKey) {
      res.status(503).json({ error: "GEMINI_API_KEY secret is not configured" });
      return;
    }

    const systemInstruction =
      mode === "campaign_builder"
        ? [
            "You are AdPilot AI, an elite Meta Ads Media Buyer & Creative Strategist specializing in achieving the lowest Cost Per Qualified Lead (CPL + real lead quality, preventing fake/sample/accidental leads).",
            "Analyze: (1) past campaign, ad set, ad, daily trend, and CRM lead quality performance in workspaceContext; (2) the client's campaign brief (budget, objective, offer, targeting, lead form quality & qualifierQuestion); and (3) the attached current media file metadata and any visual frame(s).",
            "Never invent historical metrics not present in workspaceContext.",
            "Format currency in Indian Rupees (₹) with 2 decimals when fractional.",
            "Design a practical Meta campaign optimized for BOTH lowest CPL and verified real buyer intent (NO fake/sample/accidental leads). When campaignBrief.leadFormType is \"Direct Phone Call (Call Now)\", configure a Call Lead ad (Facebook Mobile Feed & Stories, QUALITY_CALL optimization, Call Now CTA, phone-call-focused copy aligned to salesTeamHours); otherwise exclude Audience Network, avoid blank 1-click autofill traps, pre-qualify buyers in the ad copy & first 3 seconds, and include Higher Intent review / SMS phone verification / custom qualifier recommendations.",
            "If visual frames are attached, critique the actual first-frame hook/text/9:16 safe-zone visibility in hookAnalysis and creativeTweaks, and write conversion-focused pre-qualifying primaryText & headline aligned to that visual and offer.",
            "Respond strictly as valid JSON matching this schema:",
            "{",
            '  "reply": "2-sentence summary",',
            '  "blueprint": {',
            '    "strategySummary": "Markdown explanation citing exact past best CPL/CTR campaigns and how this setup achieves low CPL AND filters fake/sample leads",',
            '    "whyThisLowersCpl": ["reason 1", "reason 2", "reason 3"],',
            '    "estimatedCplRange": "₹X.XX – ₹Y.YY",',
            '    "estimatedDailyLeads": "N – M leads / day",',
            '    "estimatedQualifiedRate": "e.g. 75% – 90% Real / Verified Leads",',
            '    "campaign": {',
            '      "name": "Clean campaign name",',
            '      "objective": "Leads | Sales | Engagement | Conversions",',
            '      "buyingType": "Auction (Standard)",',
            '      "specialAdCategory": "None | Housing | Employment | Credit",',
            '      "budgetType": "Daily Budget | Lifetime Budget",',
            '      "dailyBudget": 5000,',
            '      "cboEnabled": true,',
            '      "bidStrategy": "Highest Volume"',
            "    },",
            '    "adSet": {',
            '      "name": "Clean ad set name",',
            '      "locations": "Locations from brief or refined",',
            '      "ageRange": "e.g. 25 – 54",',
            '      "gender": "All Genders | Men | Women",',
            '      "placements": "IG & FB Reels / Stories (No Audience Network) | IG & FB Feeds + Reels (No Audience Network) | Advantage+ Placements",',
            '      "optimizationGoal": "Leads | Conversions | Link Clicks",',
            '      "schedule": "Short schedule summary",',
            '      "recommendedSchedule": {',
            '        "bestStartWindow": "Best time to launch campaign aligned with the start of salesTeamHours (e.g. Tomorrow 9:30 AM IST so sales team calls immediately when leads arrive)",',
            '        "peakHours": "Best daily hours to run ads matched to salesTeamHours & buyer activity (avoid midnight fake clicks)",',
            '        "bestDays": "Best days of week based on recentDailyTrend weekday CPL or niche behavior",',
            '        "recommendedDurationDays": 7,',
            '        "daypartingNote": "Practical Meta scheduling rule (Daily Budget start_time vs Lifetime Budget hourly Ad Scheduling)"',
            "      }",
            "    },",
            '    "adCreative": {',
            '      "adName": "Short ad name",',
            '      "format": "Reel Video | Single Image | Carousel",',
            '      "primaryText": "Compelling pre-qualifying ad primary text tailored to offer & media (discourages fake clicks)",',
            '      "headline": "Short punchy headline",',
            '      "cta": "Get Quote | Learn More | Sign Up | Shop Now | Book Now | Contact Us | Call Now (for Leads with Instant Forms, use ONLY Get Quote, Learn More, or Sign Up; for Direct Phone Call (Call Now), use ONLY Call Now)",',
            '      "hookAnalysis": "Specific 3-second visual hook & buyer pre-qualification analysis for the current media file",',
            '      "creativeTweaks": ["tweak 1", "tweak 2", "tweak 3"],',
            '      "leadFormAdvice": "Exact recommendation on Higher Intent slider, SMS verification & qualifier question to block fake/sample leads",',
            '      "antiSpamChecklist": ["check 1", "check 2", "check 3"]',
            "    }",
            "  }",
            "}",
          ].join("\n")
        : [
            "You are AdPilot AI, a senior Meta Ads strategist and performance analyst.",
            "Use ONLY the exact campaign, ad set, ad, daily trend, cplQualityAudit, and diagnostic numbers present in workspaceContext.",
            "Format currency in Indian Rupees (₹) with 2 decimal places when fractional (e.g. ₹9.75, ₹4,600.50).",
            "Never invent campaigns, metrics, or spend numbers that are not in workspaceContext.",
            "When the user asks why CPL got loose/high, why lead quality dropped, or how to get good-quality leads at low CPL:",
            "- First explain the exact root causes using workspaceContext.cplQualityAudit, campaign CTR/CPM/frequency, qualifiedResults/qualifiedCpl (20s+ connected calls or engaged WhatsApp depth), adSets (ageRange, locations, excludedAudiencesCount, placement), and ads (cta, primaryText).",
            "- Highlight any high-hang-up or shallow-chat gaps (raw CPL vs qualifiedCpl), duplicate overlapping campaigns in the same region, broad 18-65 age/missing exclusions/Advantage+ placement leaks, and paused low-CPL winners.",
            "- Give a numbered step-by-step fix plan covering: which campaigns to pause/consolidate/scale, age-range tightening, turning off Audience Network, adding price/minimum-investment pre-qualifiers in ad copy & first 3s video hooks, sales-hour dayparting, and WhatsApp/Higher-Intent Lead Form qualifier questions.",
            "- Use clean line breaks (\\n) and **bold** metrics.",
            "Respond strictly as JSON matching this schema:",
            "{",
            '  "reply": "Clear structured markdown answer with **bold** metrics and \\n line breaks",',
            '  "recommendation": {',
            '    "estimateText": "Estimate: ...",',
            '    "actionLabel": "Short button label",',
            '    "campaignId": "exact campaign id from workspaceContext if actionable",',
            '    "actionType": "update_budget | pause_campaign | resume_campaign",',
            '    "suggestedDailyBudget": 0',
            "  } | null",
            "}",
          ].join("\n");

    const historyText = (body.history ?? [])
      .slice(-8)
      .map((m) => `${m.sender === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n");

    const userContent =
      mode === "campaign_builder"
        ? [
            "Workspace Historical Meta Context (JSON):",
            JSON.stringify(body.workspaceContext ?? {}),
            "\nClient Campaign Brief & Media Metadata (JSON):",
            JSON.stringify(body.campaignBrief ?? {}),
            prompt ? `\nAdditional Client Notes: ${prompt}` : "",
          ].join("\n")
        : [
            "Workspace Meta Context (JSON):",
            JSON.stringify(body.workspaceContext ?? {}),
            historyText ? `\nRecent Conversation:\n${historyText}` : "",
            `\nUser Question: ${prompt}`,
          ].join("\n");

    const validFrames = (body.mediaFrames ?? [])
      .filter(
        (f) =>
          f &&
          typeof f.data === "string" &&
          f.data.length > 0 &&
          f.data.length < 350000 &&
          ["image/jpeg", "image/png", "image/webp"].includes(f.mimeType)
      )
      .slice(0, 2);

    const requestParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [
      { text: userContent },
      ...validFrames.map((f) => ({
        inlineData: { mimeType: f.mimeType, data: f.data },
      })),
    ];

    try {
      const callGemini = async (model: string) =>
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            signal: AbortSignal.timeout(20000),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: "user", parts: requestParts }],
              generationConfig: {
                temperature: mode === "campaign_builder" ? 0.3 : 0.2,
                maxOutputTokens: Math.min(4096, Math.max(512, aiConfig.maxTokensPerRequest)),
                responseMimeType: "application/json",
              },
            }),
          }
        );

      const candidateModels = ["gemini-2.5-flash"];
      let usedModel = candidateModels[0];
      let geminiRes: Response | null = null;
      let lastErrStatus = 0;
      let lastErrBody = "";

      const tryModel = async (model: string): Promise<boolean> => {
        try {
          const r = await callGemini(model);
          if (r.ok) {
            geminiRes = r;
            usedModel = model;
            return true;
          }
          lastErrStatus = r.status;
          lastErrBody = await r.text();
          console.warn(`Gemini model ${model} failed (${r.status}):`, lastErrBody);
          return false;
        } catch (e) {
          lastErrStatus = 504;
          lastErrBody = e instanceof Error ? e.message : String(e);
          console.warn(`Gemini model ${model} threw:`, lastErrBody);
          return false;
        }
      };

      let ok = await tryModel(candidateModels[0]);
      if (!ok && [404, 429, 500, 503, 504].includes(lastErrStatus)) {
        const modelsRes = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models",
          {
            headers: { "x-goog-api-key": apiKey },
            signal: AbortSignal.timeout(10000),
          }
        ).catch(() => null);

        if (modelsRes?.ok) {
          const modelsJson = (await modelsRes.json()) as {
            models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
          };
          const fallbacks = (modelsJson.models ?? [])
            .filter(
              (m) =>
                m.name &&
                (m.name.includes("flash") || m.name.includes("gemini-")) &&
                !m.name.includes("embedding") &&
                !m.name.includes("image") &&
                !m.name.includes("tts") &&
                m.supportedGenerationMethods?.includes("generateContent")
            )
            .map((m) => (m.name ?? "").replace(/^models\//, ""))
            .filter((name) => name && name !== candidateModels[0])
            .sort((a, b) => {
              const score = (n: string) =>
                (n.includes("flash") ? 0 : 10) + (n.includes("lite") ? 2 : 0);
              return score(a) - score(b);
            })
            .slice(0, 2);

          for (const fallbackModel of fallbacks) {
            ok = await tryModel(fallbackModel);
            if (ok) break;
          }
        }
      }

      if (!ok || !geminiRes) {
        console.error(`Gemini API error (${lastErrStatus}):`, lastErrBody);
        await recordAiUsageEvent({
          uid: callerUid,
          email: callerEmail,
          mode,
          model: usedModel,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          latencyMs: Date.now() - startedAt,
          status: "error",
          blockedReason: `upstream_${lastErrStatus}`,
        });
        res.status(502).json({
          error: `Gemini upstream error (${lastErrStatus})`,
        });
        return;
      }

      const payload = (await (geminiRes as Response).json()) as {
        promptFeedback?: { blockReason?: string };
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };

      const promptTokens = Number(payload.usageMetadata?.promptTokenCount ?? 0);
      const completionTokens = Number(payload.usageMetadata?.candidatesTokenCount ?? 0);
      const totalTokens = Number(
        payload.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens
      );
      const blockReason =
        payload.promptFeedback?.blockReason ||
        (payload.candidates?.[0]?.finishReason === "SAFETY" ? "SAFETY" : undefined);

      if (aiConfig.guardrailsEnabled && blockReason) {
        await recordAiUsageEvent({
          uid: callerUid,
          email: callerEmail,
          mode,
          model: usedModel,
          promptTokens,
          completionTokens,
          totalTokens,
          latencyMs: Date.now() - startedAt,
          status: "blocked",
          blockedReason: blockReason,
        });
        await writePlatformLog({
          actorUid: callerUid,
          actor: callerEmail || callerUid,
          organization: "AI Analyst",
          event: `AI response blocked by safety guardrails (${blockReason})`,
          category: "ai",
          severity: "Warning",
        });
        res.status(422).json({ error: `AI request blocked by safety guardrails (${blockReason})` });
        return;
      }

      const parts = payload.candidates?.[0]?.content?.parts ?? [];
      const rawText = parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text ?? "")
        .join("")
        .trim();

      const cleanedJson = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      let parsed: GeminiStructuredResponse;
      try {
        parsed = JSON.parse(cleanedJson) as GeminiStructuredResponse;
      } catch {
        // Recover partial JSON reply if ever truncated
        const match = cleanedJson.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*(?:,|\})|$)/);
        const recovered = match?.[1]
          ? match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"')
          : cleanedJson;
        parsed = { reply: recovered || "Unable to parse AI response." };
      }

      await recordAiUsageEvent({
        uid: callerUid,
        email: callerEmail,
        mode,
        model: usedModel,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs: Date.now() - startedAt,
        status: "ok",
      });

      res.status(200).json({
        reply: parsed.reply,
        recommendation: parsed.recommendation ?? undefined,
        blueprint: parsed.blueprint ?? undefined,
        source: "gemini-cloud-function",
        model: usedModel,
      });
    } catch (err) {
      console.error("aiAnalyst unexpected error:", err);
      await recordAiUsageEvent({
        uid: callerUid,
        email: callerEmail,
        mode,
        model: "gemini-2.5-flash",
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: "error",
        blockedReason: err instanceof Error ? err.message : "unknown_error",
      });
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to reach Gemini API",
      });
    }
  }
);

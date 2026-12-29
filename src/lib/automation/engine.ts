import type {
  AppNotification,
  AutomationExecutionLog,
  AutomationRule,
  Campaign,
  PendingApproval,
} from "@/lib/types";

export interface EvaluatedCampaignAction {
  ruleId: string;
  ruleName: string;
  safetyMode: AutomationRule["safetyMode"];
  campaignId: string;
  campaignName: string;
  clientName: string;
  reason: string;
  actionLabel: string;
  actionType: "pause_campaign" | "update_budget";
  suggestedDailyBudget?: number;
  confidence: number;
}

export interface AutomationEvaluationResult {
  matchedRulesCount: number;
  observeLogs: AutomationExecutionLog[];
  newApprovals: PendingApproval[];
  pendingLogs: AutomationExecutionLog[];
  autoActions: EvaluatedCampaignAction[];
  notifications: AppNotification[];
}

function parseFirstRupeeOrNumber(text: string): number | null {
  const match = text.replace(/,/g, "").match(/(?:₹\s*)?(\d+(?:\.\d+)?)/);
  if (!match?.[1]) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

function clampSafeDailyBudget(currentBudget: number, targetBudget: number): number {
  const safeBase = Math.max(100, currentBudget || 500);
  const maxDelta = Math.min(10000, Math.round(safeBase * 0.15));
  const delta = Math.max(-maxDelta, Math.min(maxDelta, Math.round(targetBudget - safeBase)));
  return Math.max(100, safeBase + delta);
}

export function evaluateAutomationRules(
  rules: AutomationRule[],
  campaigns: Campaign[],
  existingApprovals: PendingApproval[]
): AutomationEvaluationResult {
  const activeRules = rules.filter((r) => r.status === "Active");
  const activeCampaigns = campaigns.filter((c) => c.status === "Active" && c.spent > 0);
  const poolCampaigns = activeCampaigns.length > 0 ? activeCampaigns : campaigns;

  const avgCplValues = poolCampaigns.filter((c) => c.cpl > 0).map((c) => c.cpl);
  const workspaceAvgCpl =
    avgCplValues.length > 0
      ? avgCplValues.reduce((s, v) => s + v, 0) / avgCplValues.length
      : 500;

  const observeLogs: AutomationExecutionLog[] = [];
  const newApprovals: PendingApproval[] = [];
  const pendingLogs: AutomationExecutionLog[] = [];
  const autoActions: EvaluatedCampaignAction[] = [];
  const notifications: AppNotification[] = [];

  const pendingKeys = new Set(
    existingApprovals
      .filter((a) => a.status === "Pending")
      .map((a) => `${a.ruleId}::${a.campaignId ?? a.campaignName}`)
  );

  let matchedRulesCount = 0;

  for (const rule of activeRules) {
    const scopedCampaigns = poolCampaigns.filter(
      (c) =>
        rule.clientScope === "All Clients" ||
        c.clientName.toLowerCase() === rule.clientScope.toLowerCase()
    );
    if (scopedCampaigns.length === 0) continue;

    const triggerText = `${rule.name} ${rule.trigger} ${rule.nodes
      .map((n) => `${n.title} ${n.subtitle}`)
      .join(" ")}`.toLowerCase();

    let targetCampaign: Campaign | undefined;
    let actionType: "pause_campaign" | "update_budget" = "update_budget";
    let suggestedDailyBudget: number | undefined;
    let actionLabel = "";
    let reason = "";
    let confidence = 86;

    if (triggerText.includes("roas")) {
      const roasMatch = triggerText.match(/roas\s*(?:<|>|below|above)?\s*(\d+(?:\.\d+)?)/);
      const threshold = roasMatch?.[1] ? Number(roasMatch[1]) : 2.5;
      const scaleUp = triggerText.includes(">") || triggerText.includes("scale") || triggerText.includes("high");
      if (scaleUp) {
        targetCampaign = scopedCampaigns.find((c) => c.roas >= threshold);
        if (targetCampaign) {
          suggestedDailyBudget = clampSafeDailyBudget(
            targetCampaign.dailyBudget,
            targetCampaign.dailyBudget * 1.15
          );
          actionType = "update_budget";
          actionLabel = `Increase daily budget to ₹${suggestedDailyBudget.toLocaleString("en-IN")}`;
          reason = `ROAS ${targetCampaign.roas.toFixed(2)}x >= ${threshold}x target`;
          confidence = 91;
        }
      } else {
        targetCampaign = scopedCampaigns.find((c) => c.roas > 0 && c.roas < threshold);
        if (targetCampaign) {
          suggestedDailyBudget = clampSafeDailyBudget(
            targetCampaign.dailyBudget,
            targetCampaign.dailyBudget * 0.85
          );
          actionType = "update_budget";
          actionLabel = `Reduce daily budget to ₹${suggestedDailyBudget.toLocaleString("en-IN")}`;
          reason = `ROAS ${targetCampaign.roas.toFixed(2)}x below ${threshold}x target`;
          confidence = 88;
        }
      }
    } else if (triggerText.includes("ctr") || triggerText.includes("fatigue")) {
      targetCampaign = scopedCampaigns.find((c) => c.impressions > 1000 && c.ctr > 0 && c.ctr < 0.9);
      if (targetCampaign) {
        suggestedDailyBudget = clampSafeDailyBudget(
          targetCampaign.dailyBudget,
          targetCampaign.dailyBudget * 0.85
        );
        actionType = "update_budget";
        actionLabel = `Cap daily budget to ₹${suggestedDailyBudget.toLocaleString("en-IN")}`;
        reason = `Low CTR (${targetCampaign.ctr.toFixed(2)}%) signals creative fatigue`;
        confidence = 84;
      }
    } else if (triggerText.includes("zero lead") || triggerText.includes("no lead") || triggerText.includes("0 lead")) {
      const spendFloor = parseFirstRupeeOrNumber(triggerText) ?? 1500;
      targetCampaign = scopedCampaigns.find((c) => c.spent >= spendFloor && c.results === 0);
      if (targetCampaign) {
        actionType = "pause_campaign";
        actionLabel = "Pause campaign with ₹" + Math.round(targetCampaign.spent).toLocaleString("en-IN") + " spend & 0 leads";
        reason = `Spent ₹${Math.round(targetCampaign.spent).toLocaleString("en-IN")} with 0 conversions`;
        confidence = 93;
      }
    } else {
      // CPL / general spend efficiency check
      const explicitCpl = triggerText.includes("cpl") ? parseFirstRupeeOrNumber(triggerText) : null;
      const cplThreshold = explicitCpl && explicitCpl > 20 ? explicitCpl : Math.max(400, workspaceAvgCpl * 1.45);
      targetCampaign =
        scopedCampaigns.find((c) => c.cpl > cplThreshold) ??
        scopedCampaigns.find((c) => c.spent >= 2000 && c.results === 0);
      if (targetCampaign) {
        if (targetCampaign.results === 0) {
          actionType = "pause_campaign";
          actionLabel = `Pause zero-conversion campaign`;
          reason = `Spend ₹${Math.round(targetCampaign.spent).toLocaleString("en-IN")} produced 0 results`;
        } else {
          suggestedDailyBudget = clampSafeDailyBudget(
            targetCampaign.dailyBudget,
            targetCampaign.dailyBudget * 0.85
          );
          actionType = "update_budget";
          actionLabel = `Reduce daily budget to ₹${suggestedDailyBudget.toLocaleString("en-IN")}`;
          reason = `CPL ₹${Math.round(targetCampaign.cpl).toLocaleString("en-IN")} exceeds guardrail (₹${Math.round(cplThreshold).toLocaleString("en-IN")})`;
        }
        confidence = 87;
      }
    }

    if (!targetCampaign) continue;
    matchedRulesCount += 1;

    const nowTs = Date.now();
    const timeLabel = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (rule.safetyMode === "Observe") {
      observeLogs.push({
        id: `log-obs-${nowTs}-${matchedRulesCount}`,
        ruleName: rule.name,
        triggerTime: timeLabel,
        targetCampaign: targetCampaign.name,
        action: `Alerted: ${reason}`,
        approvalStatus: "System",
        executionResult: "Success",
        details: `Observe mode — no Meta Ads mutation made.`,
      });
      notifications.push({
        id: `notif-obs-${nowTs}-${matchedRulesCount}`,
        title: `Automation Alert: ${rule.name}`,
        description: `${targetCampaign.name} — ${reason}.`,
        category: "Budget Alert",
        client: targetCampaign.clientName,
        timeAgo: "Just now",
        read: false,
        href: "/automation/history",
      });
    } else if (rule.safetyMode === "Recommend") {
      const dedupeKey = `${rule.id}::${targetCampaign.id}`;
      if (pendingKeys.has(dedupeKey)) continue;
      pendingKeys.add(dedupeKey);

      newApprovals.push({
        id: `app-${nowTs}-${matchedRulesCount}`,
        ruleId: rule.id,
        ruleName: rule.name,
        clientName: targetCampaign.clientName,
        campaignName: targetCampaign.name,
        campaignId: targetCampaign.id,
        proposedAction: actionLabel,
        aiConfidence: confidence,
        requestedAt: timeLabel,
        status: "Pending",
      });
      pendingLogs.push({
        id: `log-rec-${nowTs}-${matchedRulesCount}`,
        ruleName: rule.name,
        triggerTime: timeLabel,
        targetCampaign: targetCampaign.name,
        action: actionLabel,
        approvalStatus: "Pending",
        executionResult: "Awaiting Approval",
        details: `${reason} (${confidence}% confidence)`,
      });
      notifications.push({
        id: `notif-rec-${nowTs}-${matchedRulesCount}`,
        title: `Approval needed: ${rule.name}`,
        description: `${actionLabel} on ${targetCampaign.name}.`,
        category: "AI Insight",
        client: targetCampaign.clientName,
        timeAgo: "Just now",
        read: false,
        statusLabel: "Action Needed",
        href: "/automation/approvals",
      });
    } else {
      // Execute mode within ±15% / ₹10,000 daily guardrail
      autoActions.push({
        ruleId: rule.id,
        ruleName: rule.name,
        safetyMode: "Execute",
        campaignId: targetCampaign.id,
        campaignName: targetCampaign.name,
        clientName: targetCampaign.clientName,
        reason,
        actionLabel,
        actionType,
        suggestedDailyBudget,
        confidence,
      });
      notifications.push({
        id: `notif-exe-${nowTs}-${matchedRulesCount}`,
        title: `Automation executed: ${rule.name}`,
        description: `${actionLabel} on ${targetCampaign.name} (${reason}).`,
        category: "Budget Alert",
        client: targetCampaign.clientName,
        timeAgo: "Just now",
        read: false,
        href: "/automation/history",
      });
    }
  }

  return {
    matchedRulesCount,
    observeLogs,
    newApprovals,
    pendingLogs,
    autoActions,
    notifications,
  };
}

export type ClientStatus = "Active" | "Alert · High CPL" | "Paused";

export interface Client {
  id: string;
  name: string;
  legalName: string;
  contactPerson: string;
  email: string;
  phone: string;
  website: string;
  industry: string;
  currency: string;
  activeSince: string;
  assignedTeam: string;
  notes?: string;
  adAccountsCount: number;
  totalSpend: number;
  totalLeads: number;
  blendedCpl: number;
  roas: number;
  status: ClientStatus;
  hidden?: boolean;
}

export type PermissionHealth = "Healthy" | "Permission Warning" | "Auth Expired";

export interface ConnectedAsset {
  id: string;
  assetType: "Facebook Page" | "Instagram Account" | "Meta Pixel";
  assetName: string;
  identifier: string;
  rolePermission: string;
  status: "Active" | "Firing";
}

export interface MetaAdAccount {
  id: string; // e.g., act_849201442
  name: string;
  businessPortfolio: string;
  clientId: string;
  clientName: string;
  currency: string;
  timezone: string;
  lastSync: string;
  permissionStatus: PermissionHealth;
  monthlySpendCap: number;
  spend30d: number;
  activeCampaigns: number;
  assets: ConnectedAsset[];
  hidden?: boolean;
  adsFund?: number;
  balance?: number;
  isPrepayAccount?: boolean;
  fundingSourceDisplay?: string;
  accountStatusCode?: number;
}

export type CampaignStatus = "Active" | "Paused" | "Draft";
export type CampaignObjective = "Leads" | "Sales" | "Engagement" | "Conversions";

export interface CampaignAiDraft {
  brief: AiCampaignBrief;
  blueprint: AiCampaignBlueprint;
  destinationUrl?: string;
  pageId?: string;
  libraryAssetId?: string;
  scheduleLaunchMode?: "recommended" | "immediate";
  customStartIso?: string;
  launchStatus?: "PAUSED" | "ACTIVE";
}

export interface Campaign {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  adAccountId: string;
  objective: CampaignObjective;
  buyingType: string;
  specialAdCategory: string;
  status: CampaignStatus;
  budgetType: "Daily Budget" | "Lifetime Budget";
  dailyBudget: number;
  cboEnabled: boolean;
  bidStrategy: string;
  spent: number;
  results: number;
  resultsUnit: "Leads" | "Sales" | "Conv.";
  cpl: number;
  roas: number;
  frequency: number;
  cpm: number;
  cpc: number;
  ctr: number;
  impressions: number;
  reach: number;
  clicks: number;
  optimizationGoal?: string;
  qualifiedResults?: number;
  qualifiedCpl?: number;
  calls60s?: number;
  aiDraft?: CampaignAiDraft;
}

export interface AdSet {
  id: string;
  name: string;
  campaignId: string;
  campaignName: string;
  clientId: string;
  clientName: string;
  audience: string;
  locations: string;
  ageRange: string;
  gender: string;
  placement: string;
  optimizationGoal: string;
  schedule: string;
  status: "Active" | "Paused";
  dailyBudget: number;
  spent: number;
  reach: number;
  impressions: number;
  clicks: number;
  results: number;
  resultsLabel: string;
  cpl: number;
  ctr: number;
  qualifiedResults?: number;
  qualifiedCpl?: number;
  excludedAudiencesCount?: number;
  interestsCount?: number;
}

export interface AdCreative {
  id: string;
  name: string;
  adSetId: string;
  adSetName: string;
  campaignId: string;
  campaignName: string;
  clientId: string;
  clientName: string;
  format: "Reel Video" | "Carousel" | "Single Image";
  status: "Active" | "Paused";
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  leads: number;
  thumbstopRate: number;
  facebookPage: string;
  instagramHandle: string;
  primaryText: string;
  headline: string;
  destinationUrl: string;
  cta: string;
}

export interface MediaAsset {
  id: string;
  filename: string;
  clientId: string;
  clientName: string;
  type: "Video" | "Image" | "Carousel";
  metaInfo: string;
  ctr: number;
  size: string;
  uploadedAt: string;
  dimensions?: string;
  version?: number;
  activeAdsCount?: number;
  usedInAdId?: string;
  usedInAdName?: string;
  campaignName?: string;
  cpl?: number;
  performanceLabel?: string;
  previewUrl?: string;
  storagePath?: string;
}

export interface AIRecommendation {
  id: string;
  title: string;
  problem: string;
  metric: string;
  suggestedAction: string;
  estimateSummary: string;
  confidence: number;
  clientId: string;
  campaignId?: string;
  actionType?: "update_budget" | "pause_campaign" | "resume_campaign" | "review";
  suggestedDailyBudget?: number;
  status: "Pending" | "Applied" | "Dismissed";
}

export type SafetyMode = "Observe" | "Recommend" | "Execute";

export interface WorkflowNode {
  step: number;
  kind: "TRIGGER" | "CONDITION" | "AI ANALYSIS" | "APPROVAL" | "ACTION";
  title: string;
  subtitle: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  clientScope: string;
  trigger: string;
  safetyMode: SafetyMode;
  executions: number;
  status: "Active" | "Paused";
  spendLimitGuardrail?: string;
  nodes: WorkflowNode[];
}

export interface PendingApproval {
  id: string;
  ruleId: string;
  ruleName: string;
  clientName: string;
  campaignName: string;
  campaignId?: string;
  proposedAction: string;
  aiConfidence: number;
  requestedAt: string;
  status: "Pending" | "Approved" | "Rejected";
}

export interface AutomationExecutionLog {
  id: string;
  ruleName: string;
  triggerTime: string;
  targetCampaign: string;
  action: string;
  approvalStatus: "Pending" | "Auto-Approved" | "Approved" | "Rejected" | "System";
  executionResult: "Awaiting Approval" | "Success" | "Failed" | "Rejected";
  details: string;
}

export type LeadStage =
  | "New"
  | "Contacted"
  | "Interested"
  | "Qualified"
  | "Converted"
  | "Lost";

export interface LeadActivity {
  id: string;
  timestamp: string;
  text: string;
}

export interface LeadFollowUp {
  id: string;
  leadId: string;
  leadName: string;
  clientName: string;
  owner: string;
  followUpDate: string;
  channel: "Phone Call" | "WhatsApp Demo" | "Email";
  priority: "Due Today" | "Scheduled" | "Completed";
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  source: "FB Instant Form" | "IG Lead Ad" | "IG Reels Form" | "Manual Entry";
  clientId: string;
  clientName: string;
  campaignName: string;
  adName: string;
  assignedTo: string;
  status: LeadStage;
  estimatedValue: number;
  lostReason?: string;
  capturedAgo: string;
  followUpDate: string;
  activities: LeadActivity[];
}

export interface AIChatMessage {
  id: string;
  sender: "user" | "assistant";
  content: string;
  timestamp: string;
  recommendation?: {
    estimateText: string;
    actionLabel: string;
    applied?: boolean;
    campaignId?: string;
    actionType?: "update_budget" | "pause_campaign" | "resume_campaign";
    suggestedDailyBudget?: number;
  };
}

export interface AIChatThread {
  id: string;
  title: string;
  messages: AIChatMessage[];
}

export interface TeamActivityItem {
  id: string;
  timestamp: string;
  action: string;
  workspace: string;
  target: string;
}

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: "Organization Owner" | "Agency Manager" | "Analyst" | "Client User";
  assignedClients: string[];
  status: "Active" | "Invited";
  lastActive: string;
  activities?: TeamActivityItem[];
}

export type PermissionValue = "✓" | "✓ (Own)" | "—";

export interface PermissionMatrixRow {
  id: string;
  permission: string;
  superAdmin: PermissionValue;
  orgOwner: PermissionValue;
  agencyManager: PermissionValue;
  analyst: PermissionValue;
  clientUser: PermissionValue;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  category: "New Leads" | "Budget Alert" | "AI Insight" | "Integration" | "Workspace";
  client?: string;
  timeAgo: string;
  read: boolean;
  statusLabel?: "Unread" | "Action Needed";
  href: string;
}

export interface SecurityLog {
  id: string;
  timestamp: string;
  actor: string;
  event: string;
  scope?: string;
  ipAddress: string;
  severity: "Info" | "Warning" | "Critical";
}

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last_7d"
  | "last_14d"
  | "last_30d"
  | "last_90d"
  | "this_month"
  | "last_month"
  | "this_year"
  | "last_year"
  | "custom";

export interface DateRangeSelection {
  preset: DateRangePreset;
  since?: string; // YYYY-MM-DD
  until?: string; // YYYY-MM-DD
}

export interface DailyMetricPoint {
  isoDate?: string;
  date: string;
  spend: number;
  leads: number;
  cpl: number;
  roas: number;
  reach: number;
  impressions: number;
}

export interface GeneratedReport {
  id: string;
  title: string;
  type: "Monthly" | "Weekly" | "Executive" | "Creative";
  clientId: string;
  clientName: string;
  dateRange: string;
  format: "PDF" | "CSV" | "Excel (.xlsx)";
  generatedAt: string;
}

export interface ScheduledReport {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  frequency: string;
  recipients: string;
  format: "PDF" | "Excel" | "CSV";
  nextRun: string;
  status: "Active" | "Paused";
}

export interface AiCampaignMediaSummary {
  source: "library" | "upload" | "none";
  assetId?: string;
  filename: string;
  format: "Reel Video" | "Single Image" | "Carousel";
  dimensions?: string;
  aspectRatio?: string;
  durationSeconds?: number;
  sizeLabel?: string;
  pastCtr?: number;
  pastCpl?: number;
}

export interface AiCampaignBrief {
  clientId: string;
  clientName: string;
  adAccountId: string;
  objective: CampaignObjective;
  budgetType: "Daily Budget" | "Lifetime Budget";
  budgetAmount: number;
  targetCpl?: number;
  businessOffer: string;
  locations: string;
  ageRange: string;
  gender: "All Genders" | "Men" | "Women";
  leadFormType:
    | "Qualified Low-CPL (Anti-Spam)"
    | "Higher Intent"
    | "More Volume"
    | "Direct Phone Call (Call Now)"
    | "Website Conversion";
  callPhoneNumber?: string;
  qualifierQuestion?: string;
  salesTeamHours?: string;
  specialAdCategory: "None" | "Housing" | "Employment" | "Credit";
  media: AiCampaignMediaSummary;
}

export interface AiCampaignScheduleRecommendation {
  bestStartWindow: string;
  peakHours: string;
  bestDays: string;
  recommendedDurationDays: number;
  daypartingNote: string;
  recommendedStartIso?: string;
}

export interface AiCampaignBlueprint {
  strategySummary: string;
  whyThisLowersCpl: string[];
  estimatedCplRange: string;
  estimatedDailyLeads: string;
  estimatedQualifiedRate?: string;
  campaign: {
    name: string;
    objective: CampaignObjective;
    buyingType: string;
    specialAdCategory: string;
    budgetType: "Daily Budget" | "Lifetime Budget";
    dailyBudget: number;
    cboEnabled: boolean;
    bidStrategy: string;
  };
  adSet: {
    name: string;
    locations: string;
    ageRange: string;
    gender: "All Genders" | "Men" | "Women";
    placements: string;
    optimizationGoal: string;
    schedule: string;
    recommendedSchedule?: AiCampaignScheduleRecommendation;
  };
  adCreative: {
    adName: string;
    format: "Reel Video" | "Single Image" | "Carousel";
    primaryText: string;
    headline: string;
    cta:
      | "Get Quote"
      | "Learn More"
      | "Sign Up"
      | "Shop Now"
      | "Book Now"
      | "Contact Us"
      | "Call Now";
    hookAnalysis: string;
    creativeTweaks: string[];
    leadFormAdvice: string;
    antiSpamChecklist?: string[];
  };
  source?: string;
}

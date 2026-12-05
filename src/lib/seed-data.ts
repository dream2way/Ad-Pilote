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
  DailyMetricPoint,
  GeneratedReport,
  Lead,
  LeadFollowUp,
  MediaAsset,
  MetaAdAccount,
  PendingApproval,
  PermissionMatrixRow,
  ScheduledReport,
  SecurityLog,
  TeamMember,
} from "./types";

export const INITIAL_CLIENTS: Client[] = [];

export const INITIAL_AD_ACCOUNTS: MetaAdAccount[] = [];

export const INITIAL_CAMPAIGNS: Campaign[] = [];

export const INITIAL_AD_SETS: AdSet[] = [];

export const INITIAL_ADS: AdCreative[] = [];

export const INITIAL_MEDIA_ASSETS: MediaAsset[] = [];

export const INITIAL_RECOMMENDATIONS: AIRecommendation[] = [];

export const INITIAL_AUTOMATION_RULES: AutomationRule[] = [];

export const INITIAL_PENDING_APPROVALS: PendingApproval[] = [];

export const INITIAL_EXECUTION_LOGS: AutomationExecutionLog[] = [];

export const INITIAL_LEADS: Lead[] = [];

export const INITIAL_FOLLOW_UPS: LeadFollowUp[] = [];

export const INITIAL_AI_THREADS: AIChatThread[] = [];

export const INITIAL_TEAM: TeamMember[] = [];

export const INITIAL_PERMISSION_MATRIX: PermissionMatrixRow[] = [
  {
    id: "perm-1",
    permission: "View Analytics & Dashboards",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "✓",
    analyst: "✓",
    clientUser: "✓ (Own)",
  },
  {
    id: "perm-2",
    permission: "Manage Campaigns & Budgets",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "✓",
    analyst: "—",
    clientUser: "—",
  },
  {
    id: "perm-3",
    permission: "Manage Leads / CRM",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "✓",
    analyst: "✓",
    clientUser: "✓ (Own)",
  },
  {
    id: "perm-4",
    permission: "Execute AI Automation",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "✓",
    analyst: "—",
    clientUser: "—",
  },
  {
    id: "perm-5",
    permission: "Access & Export Reports",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "✓",
    analyst: "✓",
    clientUser: "✓",
  },
  {
    id: "perm-6",
    permission: "Manage Meta Integrations",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "✓",
    analyst: "—",
    clientUser: "—",
  },
  {
    id: "perm-7",
    permission: "Manage Billing & Plans",
    superAdmin: "✓",
    orgOwner: "✓",
    agencyManager: "—",
    analyst: "—",
    clientUser: "—",
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];

export const INITIAL_SECURITY_LOGS: SecurityLog[] = [];

export const PERFORMANCE_TREND_30D: DailyMetricPoint[] = [];

export const INITIAL_REPORTS: GeneratedReport[] = [];

export const INITIAL_SCHEDULED_REPORTS: ScheduledReport[] = [];

/*
 * What this file does:
 * Defines the domain types shared across the UI, routes, services, and repository contracts.
 * What calls it:
 * Most business logic files import these types, especially repositories and services.
 * What it calls:
 * It only exports TypeScript types and constants.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Reusing ORM-generated types everywhere and accidentally coupling the whole app to one persistence implementation.
 */

export const roles = ["PLATFORM_ADMIN", "ORG_ADMIN", "CSM", "LEADERSHIP"] as const;
export type UserRole = (typeof roles)[number];

export const permissions = [
  "accounts:read",
  "accounts:write",
  "playbooks:write",
  "renewals:read",
  "renewals:write",
  "health-config:read",
  "health-config:write",
  "jobs:run",
] as const;

export type Permission = (typeof permissions)[number];

export const healthSignalTypes = [
  "PRODUCT_USAGE",
  "SUPPORT_TICKET_VOLUME",
  "NPS",
  "CONTRACT_VALUE",
  "ENGAGEMENT",
] as const;
export type HealthSignalType = (typeof healthSignalTypes)[number];

export const scoreDirections = ["HIGHER_IS_BETTER", "LOWER_IS_BETTER"] as const;
export type ScoreDirection = (typeof scoreDirections)[number];

export const healthStatuses = ["HEALTHY", "WATCHLIST", "AT_RISK"] as const;
export type HealthStatus = (typeof healthStatuses)[number];

export const playbookTypes = [
  "CHECK_IN_CALL",
  "EBR_SCHEDULING",
  "EXECUTIVE_ESCALATION",
] as const;
export type PlaybookType = (typeof playbookTypes)[number];

export const playbookRunStatuses = [
  "TODO",
  "IN_PROGRESS",
  "COMPLETED",
  "SKIPPED",
] as const;
export type PlaybookRunStatus = (typeof playbookRunStatuses)[number];

export const renewalStatuses = [
  "ON_TRACK",
  "AT_RISK",
  "COMMITTED_EXPANSION",
  "CHURNED",
] as const;
export type RenewalStatus = (typeof renewalStatuses)[number];

export type Tenant = {
  id: string;
  name: string;
};

export type User = {
  id: string;
  tenantId: string | null;
  name: string;
  email: string;
  role: UserRole;
};

export type SessionRecord = {
  token: string;
  userId: string;
  tenantId: string | null;
  expiresAt: string;
};

export type AuthenticatedSession = {
  token: string;
  user: User;
  tenantId: string | null;
};

export type Account = {
  id: string;
  tenantId: string;
  ownerUserId: string;
  name: string;
  segment: string;
  contractValue: number;
  renewalDate: string;
  supportTier: string;
  usage30d: number;
  supportTickets30d: number;
  npsScore: number;
  engagementScore30d: number;
  lastCsmTouchAt: string;
};

export type HealthScoreComponent = {
  signalType: HealthSignalType;
  label: string;
  weightPercent: number;
  direction: ScoreDirection;
  floorValue: number;
  targetValue: number;
  orderIndex: number;
};

export type HealthScoreConfig = {
  id: string;
  tenantId: string;
  version: number;
  isActive: boolean;
  createdAt: string;
  components: HealthScoreComponent[];
};

export type HealthBreakdownItem = {
  signalType: HealthSignalType;
  label: string;
  weightPercent: number;
  rawValue: number;
  normalizedScore: number;
  weightedContribution: number;
};

export type AccountHealthSnapshot = {
  id: string;
  tenantId: string;
  accountId: string;
  overallScore: number;
  status: HealthStatus;
  calculatedAt: string;
  breakdown: HealthBreakdownItem[];
};

export type AccountSummary = Account & {
  ownerName: string;
  healthSnapshot: AccountHealthSnapshot | null;
  activePlaybookCount: number;
};

export type PlaybookRun = {
  id: string;
  tenantId: string;
  accountId: string;
  type: PlaybookType;
  status: PlaybookRunStatus;
  ownerUserId: string;
  dueDate: string;
  notes: string;
  outcome: string | null;
  completedAt: string | null;
  createdAt: string;
};

export type RenewalForecast = {
  id: string;
  tenantId: string;
  accountId: string;
  status: RenewalStatus;
  confidencePercent: number;
  forecastAmount: number;
  notes: string;
  attributedPlaybookRunId: string | null;
  updatedByUserId: string;
  updatedAt: string;
};

export type AuditLog = {
  id: string;
  tenantId: string;
  actorUserId: string;
  entityType: string;
  entityId: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

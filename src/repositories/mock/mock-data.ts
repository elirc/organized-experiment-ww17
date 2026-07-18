/*
 * What this file does:
 * Provides deterministic in-memory tenant data so the application can run without a live database while preserving real service and authorization flows.
 * What calls it:
 * The mock repository factory in src/repositories/mock/mock-repository-factory.ts.
 * What it calls:
 * Shared domain types from src/lib/domain/models.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating demo data as harmless and forgetting to model tenant boundaries, which trains the wrong habits for production systems.
 */

import type {
  Account,
  AccountHealthSnapshot,
  AuditLog,
  HealthScoreConfig,
  PlaybookRun,
  RenewalForecast,
  SessionRecord,
  Tenant,
  User,
} from "@/lib/domain/models";

const now = new Date("2026-04-12T16:00:00.000Z");

export const mockTenants: Tenant[] = [
  { id: "tenant-acme", name: "Acme Success Cloud" },
  { id: "tenant-orbit", name: "Orbit CS Ops" },
];

export const mockUsers: User[] = [
  { id: "user-platform-admin", tenantId: null, name: "Alex Platform", email: "alex@platform.dev", role: "PLATFORM_ADMIN" },
  { id: "user-org-admin", tenantId: "tenant-acme", name: "Morgan Admin", email: "morgan@acme.dev", role: "ORG_ADMIN" },
  { id: "user-csm", tenantId: "tenant-acme", name: "Taylor CSM", email: "taylor@acme.dev", role: "CSM" },
  { id: "user-leadership", tenantId: "tenant-acme", name: "Jordan VP", email: "jordan@acme.dev", role: "LEADERSHIP" },
  { id: "user-orbit-admin", tenantId: "tenant-orbit", name: "Riley Orbit", email: "riley@orbit.dev", role: "ORG_ADMIN" },
];

export const demoPasswords: Record<string, string> = {
  "alex@platform.dev": "demo-password",
  "morgan@acme.dev": "demo-password",
  "taylor@acme.dev": "demo-password",
  "jordan@acme.dev": "demo-password",
  "riley@orbit.dev": "demo-password",
};

export const mockAccounts: Account[] = [
  {
    id: "acct-northwind",
    tenantId: "tenant-acme",
    ownerUserId: "user-csm",
    name: "Northwind Health",
    segment: "Enterprise",
    contractValue: 120000,
    renewalDate: "2026-07-30T00:00:00.000Z",
    supportTier: "Premier",
    usage30d: 41,
    supportTickets30d: 14,
    npsScore: 3,
    engagementScore30d: 28,
    lastCsmTouchAt: "2026-03-28T10:00:00.000Z",
  },
  {
    id: "acct-horizon",
    tenantId: "tenant-acme",
    ownerUserId: "user-csm",
    name: "Horizon Freight",
    segment: "Mid-Market",
    contractValue: 64000,
    renewalDate: "2026-09-15T00:00:00.000Z",
    supportTier: "Standard",
    usage30d: 84,
    supportTickets30d: 2,
    npsScore: 9,
    engagementScore30d: 88,
    lastCsmTouchAt: "2026-04-07T10:00:00.000Z",
  },
  {
    id: "acct-orbit-hidden",
    tenantId: "tenant-orbit",
    ownerUserId: "user-orbit-admin",
    name: "Orbit Hidden Account",
    segment: "Enterprise",
    contractValue: 99000,
    renewalDate: "2026-08-20T00:00:00.000Z",
    supportTier: "Premier",
    usage30d: 66,
    supportTickets30d: 5,
    npsScore: 8,
    engagementScore30d: 71,
    lastCsmTouchAt: "2026-04-01T10:00:00.000Z",
  },
];

export const mockHealthScoreConfigs: HealthScoreConfig[] = [
  {
    id: "config-acme-v1",
    tenantId: "tenant-acme",
    version: 1,
    isActive: true,
    createdAt: now.toISOString(),
    components: [
      { signalType: "PRODUCT_USAGE", label: "Product Usage", weightPercent: 30, direction: "HIGHER_IS_BETTER", floorValue: 20, targetValue: 90, orderIndex: 0 },
      { signalType: "SUPPORT_TICKET_VOLUME", label: "Support Load", weightPercent: 20, direction: "LOWER_IS_BETTER", floorValue: 12, targetValue: 1, orderIndex: 1 },
      { signalType: "NPS", label: "NPS", weightPercent: 20, direction: "HIGHER_IS_BETTER", floorValue: 0, targetValue: 10, orderIndex: 2 },
      { signalType: "CONTRACT_VALUE", label: "Revenue Exposure", weightPercent: 15, direction: "HIGHER_IS_BETTER", floorValue: 20000, targetValue: 120000, orderIndex: 3 },
      { signalType: "ENGAGEMENT", label: "Engagement", weightPercent: 15, direction: "HIGHER_IS_BETTER", floorValue: 10, targetValue: 90, orderIndex: 4 },
    ],
  },
  {
    id: "config-orbit-v1",
    tenantId: "tenant-orbit",
    version: 1,
    isActive: true,
    createdAt: now.toISOString(),
    components: [
      { signalType: "PRODUCT_USAGE", label: "Product Usage", weightPercent: 40, direction: "HIGHER_IS_BETTER", floorValue: 20, targetValue: 95, orderIndex: 0 },
      { signalType: "SUPPORT_TICKET_VOLUME", label: "Support Load", weightPercent: 20, direction: "LOWER_IS_BETTER", floorValue: 15, targetValue: 0, orderIndex: 1 },
      { signalType: "NPS", label: "NPS", weightPercent: 20, direction: "HIGHER_IS_BETTER", floorValue: 0, targetValue: 10, orderIndex: 2 },
      { signalType: "ENGAGEMENT", label: "Engagement", weightPercent: 20, direction: "HIGHER_IS_BETTER", floorValue: 10, targetValue: 90, orderIndex: 3 },
    ],
  },
];

export const mockHealthSnapshots: AccountHealthSnapshot[] = [];

export const mockPlaybookRuns: PlaybookRun[] = [
  {
    id: "playbook-northwind-checkin",
    tenantId: "tenant-acme",
    accountId: "acct-northwind",
    type: "CHECK_IN_CALL",
    status: "IN_PROGRESS",
    ownerUserId: "user-csm",
    dueDate: "2026-04-15T00:00:00.000Z",
    notes: "Call to understand adoption drop in the admin workflow.",
    outcome: null,
    completedAt: null,
    createdAt: now.toISOString(),
  },
];

export const mockRenewalForecasts: RenewalForecast[] = [
  {
    id: "renewal-northwind",
    tenantId: "tenant-acme",
    accountId: "acct-northwind",
    status: "AT_RISK",
    confidencePercent: 52,
    forecastAmount: 120000,
    notes: "At risk due to high support load and low NPS.",
    attributedPlaybookRunId: "playbook-northwind-checkin",
    updatedByUserId: "user-csm",
    updatedAt: now.toISOString(),
  },
  {
    id: "renewal-horizon",
    tenantId: "tenant-acme",
    accountId: "acct-horizon",
    status: "COMMITTED_EXPANSION",
    confidencePercent: 81,
    forecastAmount: 92000,
    notes: "Expansion likely after warehouse rollout completes.",
    attributedPlaybookRunId: null,
    updatedByUserId: "user-org-admin",
    updatedAt: now.toISOString(),
  },
];

export const mockAuditLogs: AuditLog[] = [];
export const mockSessions: SessionRecord[] = [];

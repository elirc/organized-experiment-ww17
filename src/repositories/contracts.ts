/*
 * What this file does:
 * Declares the repository interfaces that services depend on instead of importing a concrete persistence adapter directly.
 * What calls it:
 * The repository factory, services, tests, and both the Prisma and mock repository implementations.
 * What it calls:
 * Shared domain types from src/lib/domain/models.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Skipping contracts entirely and letting service logic depend on an ORM client shape that leaks everywhere.
 */

import type {
  Account,
  AccountHealthSnapshot,
  AccountSummary,
  AuditLog,
  HealthScoreConfig,
  PlaybookRun,
  RenewalForecast,
  SessionRecord,
  Tenant,
  User,
} from "@/lib/domain/models";

export type TenantScopedContext = {
  tenantId: string;
  actorUserId: string;
};

export type AccountListFilters = {
  search?: string;
  status?: string;
};

export type CreatePlaybookRunInput = {
  accountId: string;
  type: PlaybookRun["type"];
  dueDate: string;
  notes: string;
  ownerUserId: string;
};

export type UpdatePlaybookStatusInput = {
  status: PlaybookRun["status"];
  outcome?: string | null;
};

export type UpsertRenewalForecastInput = {
  accountId: string;
  status: RenewalForecast["status"];
  confidencePercent: number;
  forecastAmount: number;
  notes: string;
  attributedPlaybookRunId?: string | null;
  updatedByUserId: string;
};

export type UpsertHealthScoreConfigInput = Omit<
  HealthScoreConfig,
  "id" | "createdAt" | "version" | "isActive"
>;

export interface UserRepository {
  listTenantUsers(tenantId: string): Promise<User[]>;
  getByEmail(email: string): Promise<User | null>;
  getById(id: string): Promise<User | null>;
  listTenants(): Promise<Tenant[]>;
}

export interface SessionRepository {
  createSession(record: SessionRecord): Promise<SessionRecord>;
  getByToken(token: string): Promise<SessionRecord | null>;
  deleteByToken(token: string): Promise<void>;
}

export interface AccountRepository {
  listAccountSummaries(
    context: TenantScopedContext,
    filters?: AccountListFilters,
  ): Promise<AccountSummary[]>;
  getById(context: TenantScopedContext, accountId: string): Promise<Account | null>;
  listByTenant(context: TenantScopedContext): Promise<Account[]>;
  listHealthSnapshots(
    context: TenantScopedContext,
  ): Promise<AccountHealthSnapshot[]>;
  replaceHealthSnapshots(
    context: TenantScopedContext,
    snapshots: AccountHealthSnapshot[],
  ): Promise<void>;
}

export interface HealthScoreConfigRepository {
  getActiveByTenant(context: TenantScopedContext): Promise<HealthScoreConfig>;
  upsertActiveByTenant(
    context: TenantScopedContext,
    input: UpsertHealthScoreConfigInput,
  ): Promise<HealthScoreConfig>;
}

export interface PlaybookRepository {
  listByAccount(
    context: TenantScopedContext,
    accountId: string,
  ): Promise<PlaybookRun[]>;
  create(
    context: TenantScopedContext,
    input: CreatePlaybookRunInput,
  ): Promise<PlaybookRun>;
  getById(
    context: TenantScopedContext,
    playbookRunId: string,
  ): Promise<PlaybookRun | null>;
  updateStatus(
    context: TenantScopedContext,
    playbookRunId: string,
    input: UpdatePlaybookStatusInput,
  ): Promise<PlaybookRun>;
}

export interface RenewalForecastRepository {
  listByTenant(context: TenantScopedContext): Promise<RenewalForecast[]>;
  upsertByAccount(
    context: TenantScopedContext,
    input: UpsertRenewalForecastInput,
  ): Promise<RenewalForecast>;
}

export interface AuditLogRepository {
  create(context: TenantScopedContext, log: AuditLog): Promise<AuditLog>;
}

export type RepositoryBundle = {
  users: UserRepository;
  sessions: SessionRepository;
  accounts: AccountRepository;
  healthScoreConfigs: HealthScoreConfigRepository;
  playbooks: PlaybookRepository;
  renewalForecasts: RenewalForecastRepository;
  auditLogs: AuditLogRepository;
};

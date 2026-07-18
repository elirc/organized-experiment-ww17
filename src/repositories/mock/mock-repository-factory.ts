/*
 * What this file does:
 * Implements the repository contracts against in-memory data while keeping tenant scoping rules identical to the Prisma path.
 * What calls it:
 * src/repositories/repository-factory.ts, services during tests, and the runtime when DATA_SOURCE=mock.
 * What it calls:
 * The repository contracts, demo data, and shared domain types.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Forgetting to scope every tenant-owned lookup by tenantId just because the backing store is "only mock data".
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
} from "@/lib/domain/models";
import type {
  AccountListFilters,
  RepositoryBundle,
  TenantScopedContext,
} from "@/repositories/contracts";
import {
  demoPasswords,
  mockAccounts,
  mockAuditLogs,
  mockHealthScoreConfigs,
  mockHealthSnapshots,
  mockPlaybookRuns,
  mockRenewalForecasts,
  mockSessions,
  mockTenants,
  mockUsers,
} from "@/repositories/mock/mock-data";

type MutableStore = {
  accounts: Account[];
  healthSnapshots: AccountHealthSnapshot[];
  healthScoreConfigs: HealthScoreConfig[];
  playbookRuns: PlaybookRun[];
  renewalForecasts: RenewalForecast[];
  sessions: SessionRecord[];
  auditLogs: AuditLog[];
};

const store: MutableStore = {
  accounts: structuredClone(mockAccounts),
  healthSnapshots: structuredClone(mockHealthSnapshots),
  healthScoreConfigs: structuredClone(mockHealthScoreConfigs),
  playbookRuns: structuredClone(mockPlaybookRuns),
  renewalForecasts: structuredClone(mockRenewalForecasts),
  sessions: structuredClone(mockSessions),
  auditLogs: structuredClone(mockAuditLogs),
};

function assertTenantScope<T extends { tenantId: string }>(
  rows: T[],
  context: TenantScopedContext,
) {
  return rows.filter((row) => row.tenantId === context.tenantId);
}

function matchesFilters(row: AccountSummary, filters?: AccountListFilters) {
  const matchesSearch = !filters?.search || row.name.toLowerCase().includes(filters.search.toLowerCase());
  const matchesStatus = !filters?.status || row.healthSnapshot?.status === filters.status;
  return matchesSearch && matchesStatus;
}

export function createMockRepositoryBundle(): RepositoryBundle {
  return {
    users: {
      async listTenantUsers(tenantId) {
        return mockUsers.filter((user) => user.tenantId === tenantId);
      },
      async getByEmail(email) {
        return mockUsers.find((user) => user.email === email) ?? null;
      },
      async getById(id) {
        return mockUsers.find((user) => user.id === id) ?? null;
      },
      async listTenants() {
        return mockTenants;
      },
    },
    sessions: {
      async createSession(record) {
        store.sessions.push(record);
        return record;
      },
      async getByToken(token) {
        return store.sessions.find((session) => session.token === token) ?? null;
      },
      async deleteByToken(token) {
        store.sessions = store.sessions.filter((session) => session.token !== token);
      },
    },
    accounts: {
      async listAccountSummaries(context, filters) {
        const snapshots = assertTenantScope(store.healthSnapshots, context);
        const summaries = assertTenantScope(store.accounts, context).map((account) => {
          const owner = mockUsers.find((user) => user.id === account.ownerUserId);
          const healthSnapshot = [...snapshots]
            .filter((snapshot) => snapshot.accountId === account.id)
            .sort((left, right) => right.calculatedAt.localeCompare(left.calculatedAt))[0] ?? null;
          const activePlaybookCount = assertTenantScope(store.playbookRuns, context).filter(
            (run) => run.accountId === account.id && (run.status === "TODO" || run.status === "IN_PROGRESS"),
          ).length;

          return {
            ...account,
            ownerName: owner?.name ?? "Unknown owner",
            healthSnapshot,
            activePlaybookCount,
          };
        });

        return summaries.filter((row) => matchesFilters(row, filters));
      },
      async getById(context, accountId) {
        return assertTenantScope(store.accounts, context).find((account) => account.id === accountId) ?? null;
      },
      async listByTenant(context) {
        return assertTenantScope(store.accounts, context);
      },
      async listHealthSnapshots(context) {
        return assertTenantScope(store.healthSnapshots, context);
      },
      async replaceHealthSnapshots(context, snapshots) {
        store.healthSnapshots = store.healthSnapshots.filter((snapshot) => snapshot.tenantId !== context.tenantId);
        store.healthSnapshots.push(...snapshots);
      },
    },
    healthScoreConfigs: {
      async getActiveByTenant(context) {
        const config = store.healthScoreConfigs.find((item) => item.tenantId === context.tenantId && item.isActive);
        if (!config) {
          throw new Error(`Missing health score config for tenant ${context.tenantId}`);
        }
        return config;
      },
      async upsertActiveByTenant(context, input) {
        const current = store.healthScoreConfigs.find((item) => item.tenantId === context.tenantId && item.isActive);
        const nextVersion = (current?.version ?? 0) + 1;

        store.healthScoreConfigs = store.healthScoreConfigs.map((item) =>
          item.tenantId === context.tenantId ? { ...item, isActive: false } : item,
        );

        const nextConfig: HealthScoreConfig = {
          id: `config-${context.tenantId}-${nextVersion}`,
          tenantId: context.tenantId,
          version: nextVersion,
          isActive: true,
          createdAt: new Date().toISOString(),
          components: input.components,
        };

        store.healthScoreConfigs.push(nextConfig);
        return nextConfig;
      },
    },
    playbooks: {
      async listByAccount(context, accountId) {
        return assertTenantScope(store.playbookRuns, context).filter((run) => run.accountId === accountId);
      },
      async create(context, input) {
        const run: PlaybookRun = {
          id: `playbook-${crypto.randomUUID()}`,
          tenantId: context.tenantId,
          accountId: input.accountId,
          type: input.type,
          status: "TODO",
          ownerUserId: input.ownerUserId,
          dueDate: input.dueDate,
          notes: input.notes,
          outcome: null,
          completedAt: null,
          createdAt: new Date().toISOString(),
        };

        store.playbookRuns.push(run);
        return run;
      },
      async getById(context, playbookRunId) {
        return assertTenantScope(store.playbookRuns, context).find((run) => run.id === playbookRunId) ?? null;
      },
      async updateStatus(context, playbookRunId, input) {
        const existing = assertTenantScope(store.playbookRuns, context).find((run) => run.id === playbookRunId);
        if (!existing) {
          throw new Error(`Playbook run ${playbookRunId} not found`);
        }

        existing.status = input.status;
        existing.outcome = input.outcome ?? null;
        existing.completedAt = input.status === "COMPLETED" ? new Date().toISOString() : null;
        return existing;
      },
    },
    renewalForecasts: {
      async listByTenant(context) {
        return assertTenantScope(store.renewalForecasts, context);
      },
      async upsertByAccount(context, input) {
        const existing = assertTenantScope(store.renewalForecasts, context).find(
          (forecast) => forecast.accountId === input.accountId,
        );

        if (existing) {
          existing.status = input.status;
          existing.confidencePercent = input.confidencePercent;
          existing.forecastAmount = input.forecastAmount;
          existing.notes = input.notes;
          existing.attributedPlaybookRunId = input.attributedPlaybookRunId ?? null;
          existing.updatedByUserId = input.updatedByUserId;
          existing.updatedAt = new Date().toISOString();
          return existing;
        }

        const forecast: RenewalForecast = {
          id: `renewal-${crypto.randomUUID()}`,
          tenantId: context.tenantId,
          accountId: input.accountId,
          status: input.status,
          confidencePercent: input.confidencePercent,
          forecastAmount: input.forecastAmount,
          notes: input.notes,
          attributedPlaybookRunId: input.attributedPlaybookRunId ?? null,
          updatedByUserId: input.updatedByUserId,
          updatedAt: new Date().toISOString(),
        };

        store.renewalForecasts.push(forecast);
        return forecast;
      },
    },
    auditLogs: {
      async create(_context, log) {
        store.auditLogs.push(log);
        return log;
      },
    },
  };
}

export function validateDemoPassword(email: string, password: string) {
  return demoPasswords[email] === password;
}

export function resetMockRepositoryState() {
  store.accounts = structuredClone(mockAccounts);
  store.healthSnapshots = structuredClone(mockHealthSnapshots);
  store.healthScoreConfigs = structuredClone(mockHealthScoreConfigs);
  store.playbookRuns = structuredClone(mockPlaybookRuns);
  store.renewalForecasts = structuredClone(mockRenewalForecasts);
  store.sessions = structuredClone(mockSessions);
  store.auditLogs = structuredClone(mockAuditLogs);
}

// ⚠️ SENIOR NOTE: The mock adapter still enforces tenantId on every lookup. Training people on insecure demo code creates insecure production code later.

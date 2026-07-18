/*
 * What this file does:
 * Handles account portfolio reads and account detail reads for the dashboard.
 * What calls it:
 * src/app/api/accounts/route.ts and src/app/api/accounts/[accountId]/route.ts.
 * What it calls:
 * The repository bundle plus health-score-service when snapshots are missing.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting route handlers stitch together account, health, playbook, and renewal data with no single owner.
 */

import type { AccountListFilters, TenantScopedContext } from "@/repositories/contracts";
import { getRepositoryBundle } from "@/repositories/repository-factory";
import { notFound } from "@/lib/http/errors";
import { recalculateTenantHealthScores } from "@/services/health-score-service";

export async function listAccountPortfolio(
  context: TenantScopedContext,
  filters?: AccountListFilters,
) {
  const repositories = getRepositoryBundle();
  const existingSnapshots = await repositories.accounts.listHealthSnapshots(context);

  if (existingSnapshots.length === 0) {
    // ⚠️ SENIOR NOTE: This lazy bootstrap is great for a demo, but larger tenants should move recalculation to a job to avoid slow first reads.
    await recalculateTenantHealthScores(context);
  }

  return repositories.accounts.listAccountSummaries(context, filters);
}

export async function getAccountDetail(
  context: TenantScopedContext,
  accountId: string,
) {
  const repositories = getRepositoryBundle();
  const account = await repositories.accounts.getById(context, accountId);

  if (!account) {
    throw notFound(`Account ${accountId} was not found in this tenant.`);
  }

  const [playbookRuns, snapshots, renewalForecasts] = await Promise.all([
    repositories.playbooks.listByAccount(context, accountId),
    repositories.accounts.listHealthSnapshots(context),
    repositories.renewalForecasts.listByTenant(context),
  ]);

  const latestSnapshot = snapshots
    .filter((snapshot) => snapshot.accountId === accountId)
    .sort((left, right) => right.calculatedAt.localeCompare(left.calculatedAt))[0] ?? null;
  const renewalForecast =
    renewalForecasts.find((forecast) => forecast.accountId === accountId) ?? null;

  return {
    account,
    latestSnapshot,
    playbookRuns,
    renewalForecast,
  };
}

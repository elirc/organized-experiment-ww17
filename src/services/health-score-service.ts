/*
 * What this file does:
 * Owns health score recalculation so routes do not embed scoring math or persistence orchestration.
 * What calls it:
 * src/services/account-service.ts, src/services/health-score-config-service.ts, and src/jobs/recalculate-tenant-health-scores.ts.
 * What it calls:
 * The repository bundle, score engine, and audit log service.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Recalculating scores ad hoc in every read path without a single authoritative function for the lifecycle.
 */

import { calculateHealthSnapshot } from "@/lib/scoring/health-score-engine";
import type { TenantScopedContext } from "@/repositories/contracts";
import { getRepositoryBundle } from "@/repositories/repository-factory";
import { recordAuditLog } from "@/services/audit-log-service";

export async function recalculateTenantHealthScores(context: TenantScopedContext) {
  const repositories = getRepositoryBundle();
  const [accounts, config] = await Promise.all([
    repositories.accounts.listByTenant(context),
    repositories.healthScoreConfigs.getActiveByTenant(context),
  ]);

  const snapshots = accounts.map((account) => calculateHealthSnapshot(account, config));
  await repositories.accounts.replaceHealthSnapshots(context, snapshots);

  await recordAuditLog(context, {
    entityType: "health_score_config",
    entityId: config.id,
    action: "health_scores.recalculated",
    metadata: {
      accountCount: accounts.length,
      version: config.version,
    },
  });

  return snapshots;
}

// ⚠️ SENIOR NOTE: Replacing snapshots in a single service call gives you one place to add transactions, job idempotency, or version pinning later.

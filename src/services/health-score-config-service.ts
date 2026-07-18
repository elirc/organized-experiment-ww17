/*
 * What this file does:
 * Owns retrieval and mutation of the active health score config and triggers downstream recalculation.
 * What calls it:
 * src/app/api/admin/health-score-config/route.ts.
 * What it calls:
 * The repository bundle, health-score-service, and audit-log-service.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Updating config rows without immediately considering the stale health snapshots they invalidate.
 */

import type { TenantScopedContext, UpsertHealthScoreConfigInput } from "@/repositories/contracts";
import { getRepositoryBundle } from "@/repositories/repository-factory";
import { recordAuditLog } from "@/services/audit-log-service";
import { recalculateTenantHealthScores } from "@/services/health-score-service";

export async function getActiveHealthScoreConfig(context: TenantScopedContext) {
  return getRepositoryBundle().healthScoreConfigs.getActiveByTenant(context);
}

export async function updateActiveHealthScoreConfig(
  context: TenantScopedContext,
  input: UpsertHealthScoreConfigInput,
) {
  const repositories = getRepositoryBundle();
  const config = await repositories.healthScoreConfigs.upsertActiveByTenant(context, input);

  await recordAuditLog(context, {
    entityType: "health_score_config",
    entityId: config.id,
    action: "health_score_config.updated",
    metadata: {
      version: config.version,
      componentCount: config.components.length,
    },
  });

  const snapshots = await recalculateTenantHealthScores(context);

  return {
    config,
    snapshots,
  };
}

// ⚠️ SENIOR NOTE: Config updates and recalculation are intentionally coupled here. Separate them carelessly and your UI can show "new config, old scores" for a long time.

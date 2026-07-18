/*
 * What this file does:
 * Records tenant-scoped audit events for high-impact changes.
 * What calls it:
 * Other services such as health score, playbook, and renewal services.
 * What it calls:
 * src/repositories/repository-factory.ts to persist audit rows.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating audit logging as optional side work instead of part of the contract for sensitive mutations.
 */

import { getRepositoryBundle } from "@/repositories/repository-factory";
import type { TenantScopedContext } from "@/repositories/contracts";

export async function recordAuditLog(
  context: TenantScopedContext,
  input: {
    entityType: string;
    entityId: string;
    action: string;
    metadata: Record<string, unknown>;
  },
) {
  const repositories = getRepositoryBundle();

  // ⚠️ SENIOR NOTE: Sensitive mutations should fail loudly if audit persistence breaks; silently swallowing logs creates false confidence during incident review.
  return repositories.auditLogs.create(context, {
    id: `audit-${crypto.randomUUID()}`,
    tenantId: context.tenantId,
    actorUserId: context.actorUserId,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    metadata: input.metadata,
    createdAt: new Date().toISOString(),
  });
}

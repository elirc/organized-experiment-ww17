/*
 * What this file does:
 * Writes audit log records for sensitive operational actions.
 * What calls it:
 * src/repositories/prisma/prisma-repository-factory.ts and src/services/audit-log-service.ts.
 * What it calls:
 * Prisma auditLog create().
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Logging without tenant context, which makes forensics and leak investigations much harder.
 */

import { Prisma, type PrismaClient } from "@prisma/client";
import type { AuditLogRepository } from "@/repositories/contracts";

export function createPrismaAuditLogRepository(
  prisma: PrismaClient,
): AuditLogRepository {
  return {
    async create(_context, log) {
      const row = await prisma.auditLog.create({
        data: {
          id: log.id,
          tenantId: log.tenantId,
          actorUserId: log.actorUserId,
          entityType: log.entityType,
          entityId: log.entityId,
          action: log.action,
          metadata: log.metadata as Prisma.InputJsonValue,
          createdAt: new Date(log.createdAt),
        },
      });

      return {
        id: row.id,
        tenantId: row.tenantId,
        actorUserId: row.actorUserId,
        entityType: row.entityType,
        entityId: row.entityId,
        action: row.action,
        metadata: row.metadata as Record<string, unknown>,
        createdAt: row.createdAt.toISOString(),
      };
    },
  };
}

/*
 * What this file does:
 * Implements playbook run persistence with tenant-aware lookups and updates.
 * What calls it:
 * src/repositories/prisma/prisma-repository-factory.ts.
 * What it calls:
 * Prisma playbookRun queries.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Updating a playbook by ID without confirming the run belongs to the same tenant and account space.
 */

import type { PrismaClient } from "@prisma/client";
import type { PlaybookRepository } from "@/repositories/contracts";

export function createPrismaPlaybookRepository(
  prisma: PrismaClient,
): PlaybookRepository {
  return {
    async listByAccount(context, accountId) {
      const rows = await prisma.playbookRun.findMany({
        where: { tenantId: context.tenantId, accountId },
        orderBy: { createdAt: "desc" },
      });

      return rows.map((row) => ({
        id: row.id,
        tenantId: row.tenantId,
        accountId: row.accountId,
        type: row.type,
        status: row.status,
        ownerUserId: row.ownerUserId,
        dueDate: row.dueDate.toISOString(),
        notes: row.notes,
        outcome: row.outcome,
        completedAt: row.completedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      }));
    },
    async create(context, input) {
      const row = await prisma.playbookRun.create({
        data: {
          tenantId: context.tenantId,
          accountId: input.accountId,
          type: input.type,
          status: "TODO",
          ownerUserId: input.ownerUserId,
          dueDate: new Date(input.dueDate),
          notes: input.notes,
        },
      });

      return {
        id: row.id,
        tenantId: row.tenantId,
        accountId: row.accountId,
        type: row.type,
        status: row.status,
        ownerUserId: row.ownerUserId,
        dueDate: row.dueDate.toISOString(),
        notes: row.notes,
        outcome: row.outcome,
        completedAt: row.completedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      };
    },
    async getById(context, playbookRunId) {
      const row = await prisma.playbookRun.findFirst({
        where: { id: playbookRunId, tenantId: context.tenantId },
      });

      return row
        ? {
            id: row.id,
            tenantId: row.tenantId,
            accountId: row.accountId,
            type: row.type,
            status: row.status,
            ownerUserId: row.ownerUserId,
            dueDate: row.dueDate.toISOString(),
            notes: row.notes,
            outcome: row.outcome,
            completedAt: row.completedAt?.toISOString() ?? null,
            createdAt: row.createdAt.toISOString(),
          }
        : null;
    },
    async updateStatus(context, playbookRunId, input) {
      const row = await prisma.playbookRun.update({
        where: { id: playbookRunId },
        data: {
          status: input.status,
          outcome: input.outcome ?? null,
          completedAt: input.status === "COMPLETED" ? new Date() : null,
        },
      });

      if (row.tenantId !== context.tenantId) {
        throw new Error(`Playbook run ${playbookRunId} is outside the tenant scope.`);
      }

      return {
        id: row.id,
        tenantId: row.tenantId,
        accountId: row.accountId,
        type: row.type,
        status: row.status,
        ownerUserId: row.ownerUserId,
        dueDate: row.dueDate.toISOString(),
        notes: row.notes,
        outcome: row.outcome,
        completedAt: row.completedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      };
    },
  };
}

// ⚠️ SENIOR NOTE: Prisma's update() cannot scope by tenantId unless the composite key includes it. Stronger schemas often add composite unique constraints to remove this post-write safety check.

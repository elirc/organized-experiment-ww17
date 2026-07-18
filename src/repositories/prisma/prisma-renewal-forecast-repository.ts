/*
 * What this file does:
 * Stores per-account renewal forecast records for a tenant.
 * What calls it:
 * src/repositories/prisma/prisma-repository-factory.ts.
 * What it calls:
 * Prisma renewalForecast queries.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Forgetting that upserts need an ownership check before they become cross-tenant overwrite bugs.
 */

import type { PrismaClient } from "@prisma/client";
import type { RenewalForecastRepository } from "@/repositories/contracts";

export function createPrismaRenewalForecastRepository(
  prisma: PrismaClient,
): RenewalForecastRepository {
  return {
    async listByTenant(context) {
      const rows = await prisma.renewalForecast.findMany({
        where: { tenantId: context.tenantId },
        orderBy: { updatedAt: "desc" },
      });

      return rows.map((row) => ({
        id: row.id,
        tenantId: row.tenantId,
        accountId: row.accountId,
        status: row.status,
        confidencePercent: row.confidencePercent,
        forecastAmount: row.forecastAmount,
        notes: row.notes,
        attributedPlaybookRunId: row.attributedPlaybookRunId,
        updatedByUserId: row.updatedByUserId,
        updatedAt: row.updatedAt.toISOString(),
      }));
    },
    async upsertByAccount(context, input) {
      const existing = await prisma.renewalForecast.findFirst({
        where: { tenantId: context.tenantId, accountId: input.accountId },
      });

      const row = existing
        ? await prisma.renewalForecast.update({
            where: { id: existing.id },
            data: {
              status: input.status,
              confidencePercent: input.confidencePercent,
              forecastAmount: input.forecastAmount,
              notes: input.notes,
              attributedPlaybookRunId: input.attributedPlaybookRunId ?? null,
              updatedByUserId: input.updatedByUserId,
            },
          })
        : await prisma.renewalForecast.create({
            data: {
              tenantId: context.tenantId,
              accountId: input.accountId,
              status: input.status,
              confidencePercent: input.confidencePercent,
              forecastAmount: input.forecastAmount,
              notes: input.notes,
              attributedPlaybookRunId: input.attributedPlaybookRunId ?? null,
              updatedByUserId: input.updatedByUserId,
            },
          });

      return {
        id: row.id,
        tenantId: row.tenantId,
        accountId: row.accountId,
        status: row.status,
        confidencePercent: row.confidencePercent,
        forecastAmount: row.forecastAmount,
        notes: row.notes,
        attributedPlaybookRunId: row.attributedPlaybookRunId,
        updatedByUserId: row.updatedByUserId,
        updatedAt: row.updatedAt.toISOString(),
      };
    },
  };
}

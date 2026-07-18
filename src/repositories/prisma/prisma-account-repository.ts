/*
 * What this file does:
 * Implements tenant-scoped account and health snapshot queries using Prisma.
 * What calls it:
 * src/repositories/prisma/prisma-repository-factory.ts.
 * What it calls:
 * Prisma account and accountHealthSnapshot queries.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Querying by account ID alone and forgetting that tenant-owned child rows also need tenant filters.
 */

import type { PrismaClient } from "@prisma/client";
import type { AccountRepository } from "@/repositories/contracts";

export function createPrismaAccountRepository(prisma: PrismaClient): AccountRepository {
  return {
    async listAccountSummaries(context, filters) {
      const accounts = await prisma.account.findMany({
        where: {
          tenantId: context.tenantId,
          name: filters?.search
            ? { contains: filters.search, mode: "insensitive" }
            : undefined,
        },
        include: {
          owner: true,
          healthSnapshots: {
            where: { tenantId: context.tenantId },
            orderBy: { calculatedAt: "desc" },
            take: 1,
          },
          playbookRuns: {
            where: {
              tenantId: context.tenantId,
              status: { in: ["TODO", "IN_PROGRESS"] },
            },
          },
        },
        orderBy: { name: "asc" },
      });

      return accounts
        .map((account) => ({
          id: account.id,
          tenantId: account.tenantId,
          ownerUserId: account.ownerUserId,
          name: account.name,
          segment: account.segment,
          contractValue: account.contractValue,
          renewalDate: account.renewalDate.toISOString(),
          supportTier: account.supportTier,
          usage30d: account.usage30d,
          supportTickets30d: account.supportTickets30d,
          npsScore: account.npsScore,
          engagementScore30d: account.engagementScore30d,
          lastCsmTouchAt: account.lastCsmTouchAt.toISOString(),
          ownerName: account.owner.name,
          healthSnapshot: account.healthSnapshots[0]
            ? {
                id: account.healthSnapshots[0].id,
                tenantId: account.healthSnapshots[0].tenantId,
                accountId: account.healthSnapshots[0].accountId,
                overallScore: account.healthSnapshots[0].overallScore,
                status: account.healthSnapshots[0].status,
                calculatedAt: account.healthSnapshots[0].calculatedAt.toISOString(),
                breakdown: account.healthSnapshots[0].breakdownJson as never,
              }
            : null,
          activePlaybookCount: account.playbookRuns.length,
        }))
        .filter((account) =>
          filters?.status ? account.healthSnapshot?.status === filters.status : true,
        );
    },
    async getById(context, accountId) {
      const account = await prisma.account.findFirst({
        where: { id: accountId, tenantId: context.tenantId },
      });

      return account
        ? {
            id: account.id,
            tenantId: account.tenantId,
            ownerUserId: account.ownerUserId,
            name: account.name,
            segment: account.segment,
            contractValue: account.contractValue,
            renewalDate: account.renewalDate.toISOString(),
            supportTier: account.supportTier,
            usage30d: account.usage30d,
            supportTickets30d: account.supportTickets30d,
            npsScore: account.npsScore,
            engagementScore30d: account.engagementScore30d,
            lastCsmTouchAt: account.lastCsmTouchAt.toISOString(),
          }
        : null;
    },
    async listByTenant(context) {
      const accounts = await prisma.account.findMany({
        where: { tenantId: context.tenantId },
      });

      return accounts.map((account) => ({
        id: account.id,
        tenantId: account.tenantId,
        ownerUserId: account.ownerUserId,
        name: account.name,
        segment: account.segment,
        contractValue: account.contractValue,
        renewalDate: account.renewalDate.toISOString(),
        supportTier: account.supportTier,
        usage30d: account.usage30d,
        supportTickets30d: account.supportTickets30d,
        npsScore: account.npsScore,
        engagementScore30d: account.engagementScore30d,
        lastCsmTouchAt: account.lastCsmTouchAt.toISOString(),
      }));
    },
    async listHealthSnapshots(context) {
      const snapshots = await prisma.accountHealthSnapshot.findMany({
        where: { tenantId: context.tenantId },
        orderBy: { calculatedAt: "desc" },
      });

      return snapshots.map((snapshot) => ({
        id: snapshot.id,
        tenantId: snapshot.tenantId,
        accountId: snapshot.accountId,
        overallScore: snapshot.overallScore,
        status: snapshot.status,
        calculatedAt: snapshot.calculatedAt.toISOString(),
        breakdown: snapshot.breakdownJson as never,
      }));
    },
    async replaceHealthSnapshots(context, snapshots) {
      await prisma.$transaction([
        prisma.accountHealthSnapshot.deleteMany({
          where: { tenantId: context.tenantId },
        }),
        prisma.accountHealthSnapshot.createMany({
          data: snapshots.map((snapshot) => ({
            id: snapshot.id,
            tenantId: snapshot.tenantId,
            accountId: snapshot.accountId,
            overallScore: snapshot.overallScore,
            status: snapshot.status,
            calculatedAt: new Date(snapshot.calculatedAt),
            breakdownJson: snapshot.breakdown,
          })),
        }),
      ]);
    },
  };
}

// ⚠️ SENIOR NOTE: Child includes like healthSnapshots and playbookRuns still carry tenant filters. Parent scoping alone is not enough when IDs can be guessed or copied across joins.

/*
 * What this file does:
 * Reads and writes session tokens used by the auth layer.
 * What calls it:
 * src/repositories/prisma/prisma-repository-factory.ts and src/lib/auth/session.ts.
 * What it calls:
 * Prisma session queries.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating session lookups as an auth detail instead of part of the data boundary that deserves explicit ownership.
 */

import type { PrismaClient } from "@prisma/client";
import type { SessionRepository } from "@/repositories/contracts";

export function createPrismaSessionRepository(
  prisma: PrismaClient,
): SessionRepository {
  return {
    async createSession(record) {
      const row = await prisma.session.create({
        data: {
          token: record.token,
          tenantId: record.tenantId,
          userId: record.userId,
          expiresAt: new Date(record.expiresAt),
        },
      });

      return {
        token: row.token,
        tenantId: row.tenantId,
        userId: row.userId,
        expiresAt: row.expiresAt.toISOString(),
      };
    },
    async getByToken(token) {
      const row = await prisma.session.findUnique({ where: { token } });

      return row
        ? {
            token: row.token,
            tenantId: row.tenantId,
            userId: row.userId,
            expiresAt: row.expiresAt.toISOString(),
          }
        : null;
    },
    async deleteByToken(token) {
      await prisma.session.deleteMany({ where: { token } });
    },
  };
}

/*
 * What this file does:
 * Loads users and tenants for auth and ownership displays.
 * What calls it:
 * src/repositories/prisma/prisma-repository-factory.ts and src/lib/auth/session.ts.
 * What it calls:
 * Prisma user and tenant queries.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Mixing platform and tenant users together without a clear nullability story for tenantId.
 */

import type { PrismaClient } from "@prisma/client";
import type { UserRepository } from "@/repositories/contracts";

export function createPrismaUserRepository(prisma: PrismaClient): UserRepository {
  return {
    async listTenantUsers(tenantId) {
      const users = await prisma.user.findMany({
        where: { tenantId },
        orderBy: { name: "asc" },
      });

      return users.map((user) => ({
        id: user.id,
        tenantId: user.tenantId,
        name: user.name,
        email: user.email,
        role: user.role,
      }));
    },
    async getByEmail(email) {
      const user = await prisma.user.findUnique({ where: { email } });
      return user
        ? {
            id: user.id,
            tenantId: user.tenantId,
            name: user.name,
            email: user.email,
            role: user.role,
          }
        : null;
    },
    async getById(id) {
      const user = await prisma.user.findUnique({ where: { id } });
      return user
        ? {
            id: user.id,
            tenantId: user.tenantId,
            name: user.name,
            email: user.email,
            role: user.role,
          }
        : null;
    },
    async listTenants() {
      const tenants = await prisma.tenant.findMany({ orderBy: { name: "asc" } });
      return tenants.map((tenant) => ({
        id: tenant.id,
        name: tenant.name,
      }));
    },
  };
}

/*
 * What this file does:
 * Wires the repository contracts to Prisma-backed implementations for production-style data access.
 * What calls it:
 * src/repositories/repository-factory.ts.
 * What it calls:
 * Concrete Prisma repositories and the Prisma client singleton.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Mixing mock and Prisma logic together until no one knows which path is responsible for the real tenant rules.
 */

import { prisma } from "@/lib/db/prisma";
import type { RepositoryBundle } from "@/repositories/contracts";
import { createPrismaAccountRepository } from "@/repositories/prisma/prisma-account-repository";
import { createPrismaAuditLogRepository } from "@/repositories/prisma/prisma-audit-log-repository";
import { createPrismaHealthScoreConfigRepository } from "@/repositories/prisma/prisma-health-config-repository";
import { createPrismaPlaybookRepository } from "@/repositories/prisma/prisma-playbook-repository";
import { createPrismaRenewalForecastRepository } from "@/repositories/prisma/prisma-renewal-forecast-repository";
import { createPrismaSessionRepository } from "@/repositories/prisma/prisma-session-repository";
import { createPrismaUserRepository } from "@/repositories/prisma/prisma-user-repository";

export function createPrismaRepositoryBundle(): RepositoryBundle {
  return {
    users: createPrismaUserRepository(prisma),
    sessions: createPrismaSessionRepository(prisma),
    accounts: createPrismaAccountRepository(prisma),
    healthScoreConfigs: createPrismaHealthScoreConfigRepository(prisma),
    playbooks: createPrismaPlaybookRepository(prisma),
    renewalForecasts: createPrismaRenewalForecastRepository(prisma),
    auditLogs: createPrismaAuditLogRepository(prisma),
  };
}

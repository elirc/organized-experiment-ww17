/*
 * What this file does:
 * Chooses the active repository adapter so the rest of the app can stay unaware of mock-vs-Prisma infrastructure details.
 * What calls it:
 * Auth/session helpers, services, and route handlers.
 * What it calls:
 * The mock and Prisma repository factories.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Sprinkling `if (mock)` conditionals across business logic instead of isolating that decision here.
 */

import type { RepositoryBundle } from "@/repositories/contracts";
import { createMockRepositoryBundle } from "@/repositories/mock/mock-repository-factory";
import { createPrismaRepositoryBundle } from "@/repositories/prisma/prisma-repository-factory";

let cachedBundle: RepositoryBundle | null = null;

export function getRepositoryBundle() {
  if (cachedBundle) {
    return cachedBundle;
  }

  // ⚠️ SENIOR NOTE: Centralizing adapter selection prevents auth, services, and routes from diverging on which data source owns the truth.
  cachedBundle =
    process.env.DATA_SOURCE === "prisma"
      ? createPrismaRepositoryBundle()
      : createMockRepositoryBundle();

  return cachedBundle;
}

export function resetRepositoryBundleForTests() {
  cachedBundle = null;
}

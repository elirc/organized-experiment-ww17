/*
 * What this file does:
 * Provides the singleton Prisma client used by the real persistence adapter.
 * What calls it:
 * The Prisma repository implementations under src/repositories/prisma.
 * What it calls:
 * PrismaClient from @prisma/client.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Creating a new Prisma client per request and leaking connections during local development.
 */

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

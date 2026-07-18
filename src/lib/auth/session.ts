/*
 * What this file does:
 * Resolves request sessions from a cookie, authenticates demo users, and creates or clears sessions.
 * What calls it:
 * Route wrappers in src/lib/middleware/with-route-contract.ts and auth routes under src/app/api/auth.
 * What it calls:
 * The repository bundle and mock credential validator.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Trusting cookie contents directly instead of looking up a server-side session record.
 */

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getRepositoryBundle } from "@/repositories/repository-factory";
import { validateDemoPassword } from "@/repositories/mock/mock-repository-factory";
import type { AuthenticatedSession, SessionRecord } from "@/lib/domain/models";
import { badRequest, unauthorized } from "@/lib/http/errors";

export const SESSION_COOKIE_NAME = "signaldesk_session";

async function hydrateSession(record: SessionRecord): Promise<AuthenticatedSession | null> {
  const repositories = getRepositoryBundle();
  const user = await repositories.users.getById(record.userId);

  if (!user) {
    return null;
  }

  if (new Date(record.expiresAt) <= new Date()) {
    await repositories.sessions.deleteByToken(record.token);
    return null;
  }

  return {
    token: record.token,
    user,
    tenantId: record.tenantId ?? user.tenantId,
  };
}

export async function getCurrentSessionFromRequest(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const repositories = getRepositoryBundle();
  const sessionRecord = await repositories.sessions.getByToken(token);
  if (!sessionRecord) {
    return null;
  }

  return hydrateSession(sessionRecord);
}

export async function getCurrentSessionFromCookieStore() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const repositories = getRepositoryBundle();
  const sessionRecord = await repositories.sessions.getByToken(token);
  if (!sessionRecord) {
    return null;
  }

  return hydrateSession(sessionRecord);
}

export async function createSessionForCredentials(input: {
  email: string;
  password: string;
  tenantId?: string;
}) {
  const repositories = getRepositoryBundle();
  const user = await repositories.users.getByEmail(input.email);

  if (!user || !validateDemoPassword(input.email, input.password)) {
    throw unauthorized("Invalid demo credentials.");
  }

  const tenantId = user.tenantId ?? input.tenantId ?? null;
  if (!tenantId && user.role !== "PLATFORM_ADMIN") {
    throw badRequest("A tenant-scoped user must have a tenant.");
  }

  if (user.role === "PLATFORM_ADMIN" && !tenantId) {
    throw badRequest("Platform admins must choose a tenant context for tenant-scoped workflows.");
  }

  // ⚠️ SENIOR NOTE: Platform-level identities still need an explicit tenant context here because the rest of the app is intentionally tenant-scoped by default.
  const record: SessionRecord = {
    token: crypto.randomUUID(),
    userId: user.id,
    tenantId,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString(),
  };

  await repositories.sessions.createSession(record);
  const session = await hydrateSession(record);

  if (!session) {
    throw unauthorized("Unable to create a valid session.");
  }

  return session;
}

export async function destroySessionByToken(token: string) {
  const repositories = getRepositoryBundle();
  await repositories.sessions.deleteByToken(token);
}

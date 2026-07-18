/*
 * What this file does:
 * Exposes public shell data for the demo login screen and current session display.
 * What calls it:
 * src/hooks/use-bootstrap.ts.
 * What it calls:
 * src/lib/auth/session.ts and the user repository via src/repositories/repository-factory.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Marking this endpoint as fully public but accidentally including more tenant data than the unauthenticated shell actually needs.
 */

import { NextResponse, type NextRequest } from "next/server";
import { getCurrentSessionFromRequest } from "@/lib/auth/session";
import { getRepositoryBundle } from "@/repositories/repository-factory";

export async function GET(request: NextRequest) {
  const repositories = getRepositoryBundle();
  const [session, tenants] = await Promise.all([
    getCurrentSessionFromRequest(request),
    repositories.users.listTenants(),
  ]);

  return NextResponse.json({
    session,
    demoUsers: [
      { email: "morgan@acme.dev", role: "ORG_ADMIN", tenantId: "tenant-acme" },
      { email: "taylor@acme.dev", role: "CSM", tenantId: "tenant-acme" },
      { email: "jordan@acme.dev", role: "LEADERSHIP", tenantId: "tenant-acme" },
      { email: "alex@platform.dev", role: "PLATFORM_ADMIN", tenantId: "tenant-acme" },
    ],
    tenants,
    demoPassword: "demo-password",
  });
}

/*
 * What this file does:
 * Returns the currently authenticated session for client bootstrapping.
 * What calls it:
 * This route is available for direct inspection and future client hooks; the current shell mainly uses /api/bootstrap.
 * What it calls:
 * src/lib/auth/session.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Assuming the client can infer its role and tenant context from local state instead of asking the server.
 */

import { NextResponse, type NextRequest } from "next/server";
import { getCurrentSessionFromRequest } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const session = await getCurrentSessionFromRequest(request);
  return NextResponse.json({ session });
}

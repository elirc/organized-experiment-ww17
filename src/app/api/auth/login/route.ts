/*
 * What this file does:
 * Authenticates a demo user and sets the session cookie.
 * What calls it:
 * src/hooks/use-bootstrap.ts via a login mutation.
 * What it calls:
 * src/lib/validation/auth-schemas.ts and src/lib/auth/session.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Returning a token in JSON and asking the client to manage auth state manually instead of setting an HTTP-only cookie.
 */

import { NextResponse } from "next/server";
import { createSessionForCredentials, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { loginSchema } from "@/lib/validation/auth-schemas";

export const POST = withRouteContract({
  bodySchema: loginSchema,
  async handler({ body }) {
    const session = await createSessionForCredentials(body);
    const response = NextResponse.json({ session });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: session.token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: new Date(Date.now() + 1000 * 60 * 60 * 12),
    });

    return response;
  },
});

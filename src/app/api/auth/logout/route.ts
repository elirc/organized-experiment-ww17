/*
 * What this file does:
 * Clears the current session and removes the auth cookie.
 * What calls it:
 * src/hooks/use-bootstrap.ts via a logout mutation.
 * What it calls:
 * src/lib/auth/session.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Deleting only the cookie and leaving a valid server-side session token behind.
 */

import { NextResponse, type NextRequest } from "next/server";
import {
  destroySessionByToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await destroySessionByToken(token);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(0),
  });

  return response;
}

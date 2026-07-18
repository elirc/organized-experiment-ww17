/*
 * What this file does:
 * Validates auth-related request bodies.
 * What calls it:
 * src/app/api/auth/login/route.ts.
 * What it calls:
 * Zod.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Accepting arbitrary credential payloads and relying on the auth code to clean up malformed input later.
 */

import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  tenantId: z.string().optional(),
});

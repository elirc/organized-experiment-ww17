/*
 * What this file does:
 * Centralizes request auth, permission checks, Zod body parsing, and consistent JSON responses for App Router handlers.
 * What calls it:
 * API route files under src/app/api.
 * What it calls:
 * src/lib/auth/session.ts, src/lib/auth/permissions.ts, Zod schemas, and src/lib/http/errors.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Repeating auth and parse logic in every route until one endpoint accidentally skips a check.
 */

import { ZodError, type ZodType } from "zod";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getCurrentSessionFromRequest } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import type { AuthenticatedSession, Permission } from "@/lib/domain/models";
import { AppError, badRequest, forbidden, unauthorized } from "@/lib/http/errors";

type RouteContext<TBody> = {
  request: NextRequest;
  params: Promise<Record<string, string | string[] | undefined>>;
  body: TBody;
  session: AuthenticatedSession | null;
};

type RouteOptions<TBody> = {
  permission?: Permission;
  requireTenant?: boolean;
  bodySchema?: ZodType<TBody>;
  handler: (context: RouteContext<TBody>) => Promise<NextResponse>;
};

export function withRouteContract<TBody = undefined>({
  permission,
  requireTenant = false,
  bodySchema,
  handler,
}: RouteOptions<TBody>) {
  return async (
    request: NextRequest,
    { params }: { params: Promise<Record<string, string | string[] | undefined>> },
  ) => {
    try {
      const session = await getCurrentSessionFromRequest(request);

      if (permission) {
        if (!session) {
          throw unauthorized();
        }

        if (!hasPermission(session.user.role, permission)) {
          throw forbidden();
        }
      }

      if (requireTenant && !session?.tenantId) {
        throw badRequest("A tenant context is required for this endpoint.");
      }

      const body = bodySchema
        ? bodySchema.parse(await request.json())
        : (undefined as TBody);

      return handler({ request, params, body, session });
    } catch (error) {
      if (error instanceof AppError) {
        return NextResponse.json(
          {
            error: {
              code: error.code,
              message: error.message,
              details: error.details,
            },
          },
          { status: error.statusCode },
        );
      }

      if (error instanceof ZodError) {
        return NextResponse.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Request validation failed.",
              details: error.flatten(),
            },
          },
          { status: 400 },
        );
      }

      return NextResponse.json(
        {
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "An unexpected error occurred.",
          },
        },
        { status: 500 },
      );
    }
  };
}

// ⚠️ SENIOR NOTE: The guard runs before the route body reaches business logic. If this wrapper is bypassed, one endpoint can silently become the insecure exception.

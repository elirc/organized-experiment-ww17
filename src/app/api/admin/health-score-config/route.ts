/*
 * What this file does:
 * Serves and updates the active health score configuration for the tenant.
 * What calls it:
 * src/hooks/use-health-score-config.ts.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts, src/lib/validation/health-score-schemas.ts, and src/services/health-score-config-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting the config form write partial state without a single authoritative validation boundary.
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { healthScoreConfigSchema } from "@/lib/validation/health-score-schemas";
import {
  getActiveHealthScoreConfig,
  updateActiveHealthScoreConfig,
} from "@/services/health-score-config-service";

export const GET = withRouteContract({
  permission: "health-config:read",
  requireTenant: true,
  async handler({ session }) {
    const config = await getActiveHealthScoreConfig({
      tenantId: session!.tenantId!,
      actorUserId: session!.user.id,
    });

    return NextResponse.json({ config });
  },
});

export const POST = withRouteContract({
  permission: "health-config:write",
  requireTenant: true,
  bodySchema: healthScoreConfigSchema,
  async handler({ body, session }) {
    const result = await updateActiveHealthScoreConfig(
      {
        tenantId: session!.tenantId!,
        actorUserId: session!.user.id,
      },
      {
        tenantId: session!.tenantId!,
        components: body.components,
      },
    );

    return NextResponse.json(result);
  },
});

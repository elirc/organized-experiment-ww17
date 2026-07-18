/*
 * What this file does:
 * Lists and upserts tenant renewal forecasts.
 * What calls it:
 * src/hooks/use-renewal-forecasts.ts and src/hooks/use-account-detail.ts.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts, src/lib/validation/renewal-schemas.ts, and src/services/renewal-forecast-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating renewal forecast updates as low-risk CRUD even though they shape revenue reporting and exec visibility.
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { upsertRenewalForecastSchema } from "@/lib/validation/renewal-schemas";
import {
  listRenewalForecasts,
  upsertRenewalForecast,
} from "@/services/renewal-forecast-service";

export const GET = withRouteContract({
  permission: "renewals:read",
  requireTenant: true,
  async handler({ session }) {
    const forecasts = await listRenewalForecasts({
      tenantId: session!.tenantId!,
      actorUserId: session!.user.id,
    });

    return NextResponse.json({ forecasts });
  },
});

export const POST = withRouteContract({
  permission: "renewals:write",
  requireTenant: true,
  bodySchema: upsertRenewalForecastSchema,
  async handler({ body, session }) {
    const forecast = await upsertRenewalForecast(
      {
        tenantId: session!.tenantId!,
        actorUserId: session!.user.id,
      },
      {
        ...body,
        updatedByUserId: session!.user.id,
      },
    );

    return NextResponse.json({ forecast });
  },
});

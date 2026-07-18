/*
 * What this file does:
 * Lists the tenant's account portfolio with health snapshots and active playbook counts.
 * What calls it:
 * src/hooks/use-accounts.ts.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts, src/lib/validation/account-schemas.ts, and src/services/account-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Parsing search and status filters manually and skipping validation because "they're just query params".
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { accountListFiltersSchema } from "@/lib/validation/account-schemas";
import { listAccountPortfolio } from "@/services/account-service";

export const GET = withRouteContract({
  permission: "accounts:read",
  requireTenant: true,
  async handler({ request, session }) {
    const url = new URL(request.url);
    const filters = accountListFiltersSchema.parse({
      search: url.searchParams.get("search") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });

    const accounts = await listAccountPortfolio(
      {
        tenantId: session!.tenantId!,
        actorUserId: session!.user.id,
      },
      filters,
    );

    return NextResponse.json({ accounts });
  },
});

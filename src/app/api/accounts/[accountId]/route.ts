/*
 * What this file does:
 * Returns a single account's detail view with the latest health snapshot, playbook runs, and renewal forecast.
 * What calls it:
 * src/hooks/use-account-detail.ts.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts and src/services/account-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting the client call multiple endpoints and stitch the detail object together with inconsistent timing and permission checks.
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { getAccountDetail } from "@/services/account-service";

export const GET = withRouteContract({
  permission: "accounts:read",
  requireTenant: true,
  async handler({ params, session }) {
    const resolvedParams = await params;
    const accountId = String(resolvedParams.accountId);
    const detail = await getAccountDetail(
      {
        tenantId: session!.tenantId!,
        actorUserId: session!.user.id,
      },
      accountId,
    );

    return NextResponse.json(detail);
  },
});

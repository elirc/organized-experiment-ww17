/*
 * What this file does:
 * Creates a new playbook run for an account.
 * What calls it:
 * src/hooks/use-account-detail.ts.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts, src/lib/validation/account-schemas.ts, and src/services/playbook-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Trusting accountId from the body when the route path is the source of truth.
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { createPlaybookRunSchema } from "@/lib/validation/account-schemas";
import { createPlaybookRun } from "@/services/playbook-service";

export const POST = withRouteContract({
  permission: "playbooks:write",
  requireTenant: true,
  bodySchema: createPlaybookRunSchema,
  async handler({ params, body, session }) {
    const resolvedParams = await params;
    const playbookRun = await createPlaybookRun(
      {
        tenantId: session!.tenantId!,
        actorUserId: session!.user.id,
      },
      {
        ...body,
        accountId: String(resolvedParams.accountId),
      },
    );

    return NextResponse.json({ playbookRun }, { status: 201 });
  },
});

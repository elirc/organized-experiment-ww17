/*
 * What this file does:
 * Applies a validated playbook status transition.
 * What calls it:
 * src/hooks/use-account-detail.ts.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts, src/lib/validation/playbook-schemas.ts, and src/services/playbook-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating PATCH as a direct persistence update instead of a state transition request.
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { updatePlaybookStatusSchema } from "@/lib/validation/playbook-schemas";
import { transitionPlaybookRunStatus } from "@/services/playbook-service";

export const PATCH = withRouteContract({
  permission: "playbooks:write",
  requireTenant: true,
  bodySchema: updatePlaybookStatusSchema,
  async handler({ params, body, session }) {
    const resolvedParams = await params;
    const playbookRun = await transitionPlaybookRunStatus(
      {
        tenantId: session!.tenantId!,
        actorUserId: session!.user.id,
      },
      String(resolvedParams.playbookRunId),
      body,
    );

    return NextResponse.json({ playbookRun });
  },
});

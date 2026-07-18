/*
 * What this file does:
 * Triggers a tenant-wide health score recalculation through a job-style entry point.
 * What calls it:
 * src/hooks/use-health-score-config.ts after config updates and a manual recalc action in the UI.
 * What it calls:
 * src/lib/middleware/with-route-contract.ts and src/jobs/recalculate-tenant-health-scores.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Running admin jobs without an explicit permission gate because "only internal buttons call this route".
 */

import { NextResponse } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { runRecalculateHealthJob } from "@/jobs/recalculate-tenant-health-scores";

export const POST = withRouteContract({
  permission: "jobs:run",
  requireTenant: true,
  async handler({ session }) {
    const snapshots = await runRecalculateHealthJob({
      tenantId: session!.tenantId!,
      actorUserId: session!.user.id,
    });

    return NextResponse.json({
      success: true,
      snapshotCount: snapshots.length,
    });
  },
});

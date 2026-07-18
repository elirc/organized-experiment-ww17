/*
 * What this file does:
 * Wraps tenant-wide health score recomputation in a job-style entry point.
 * What calls it:
 * src/app/api/admin/jobs/recalculate-health/route.ts.
 * What it calls:
 * src/services/health-score-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Putting the recalculation loop directly in the route, making it harder to move into a queue later.
 */

import type { TenantScopedContext } from "@/repositories/contracts";
import { recalculateTenantHealthScores } from "@/services/health-score-service";

export async function runRecalculateHealthJob(context: TenantScopedContext) {
  return recalculateTenantHealthScores(context);
}

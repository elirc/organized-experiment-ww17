/*
 * What this file does:
 * Validates renewal forecast upserts at the request boundary.
 * What calls it:
 * src/app/api/renewal-forecasts/route.ts.
 * What it calls:
 * Zod and the renewal status enum.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Accepting unrealistic confidence percentages or negative revenue amounts and pushing cleanup downstream.
 */

import { z } from "zod";
import { renewalStatuses } from "@/lib/domain/models";

export const upsertRenewalForecastSchema = z.object({
  accountId: z.string().min(1),
  status: z.enum(renewalStatuses),
  confidencePercent: z.number().int().min(0).max(100),
  forecastAmount: z.number().int().min(0),
  notes: z.string().trim().min(5).max(600),
  attributedPlaybookRunId: z.string().min(1).nullable().optional(),
});

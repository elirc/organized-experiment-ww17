/*
 * What this file does:
 * Defines query parsing and payload validation around account-related routes.
 * What calls it:
 * src/app/api/accounts/route.ts and src/app/api/accounts/[accountId]/playbook-runs/route.ts.
 * What it calls:
 * Zod and domain enum literals.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Parsing query params ad hoc in the route and forgetting to normalize empty strings or bad enum values.
 */

import { z } from "zod";
import { healthStatuses, playbookTypes } from "@/lib/domain/models";

export const accountListFiltersSchema = z.object({
  search: z.string().trim().min(1).optional(),
  status: z.enum(healthStatuses).optional(),
});

export const createPlaybookRunSchema = z.object({
  type: z.enum(playbookTypes),
  dueDate: z.string().datetime(),
  notes: z.string().trim().min(5).max(500),
  ownerUserId: z.string().min(1),
});

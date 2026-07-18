/*
 * What this file does:
 * Validates playbook status transitions before the service layer applies transition rules.
 * What calls it:
 * src/app/api/playbook-runs/[playbookRunId]/status/route.ts.
 * What it calls:
 * Zod and the playbook status enum.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Assuming a valid enum value automatically means a valid state transition.
 */

import { z } from "zod";
import { playbookRunStatuses } from "@/lib/domain/models";

export const updatePlaybookStatusSchema = z
  .object({
    status: z.enum(playbookRunStatuses),
    outcome: z.string().trim().max(500).optional(),
  })
  .superRefine((value, context) => {
    if (value.status === "COMPLETED" && !value.outcome) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Completed playbooks require an outcome summary.",
        path: ["outcome"],
      });
    }
  });

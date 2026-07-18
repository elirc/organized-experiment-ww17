/*
 * What this file does:
 * Validates the health score configuration payload and enforces business invariants at the API boundary.
 * What calls it:
 * src/app/api/admin/health-score-config/route.ts.
 * What it calls:
 * Zod and the health score enums from src/lib/domain/models.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Validating each row independently but forgetting cross-row rules like duplicate signal types or weights summing to 100.
 */

import { z } from "zod";
import { healthSignalTypes, scoreDirections } from "@/lib/domain/models";

export const healthScoreConfigSchema = z
  .object({
    tenantId: z.string().optional(),
    components: z
      .array(
        z.object({
          signalType: z.enum(healthSignalTypes),
          label: z.string().trim().min(2).max(50),
          weightPercent: z.number().int().min(5).max(60),
          direction: z.enum(scoreDirections),
          floorValue: z.number().int(),
          targetValue: z.number().int(),
          orderIndex: z.number().int().min(0),
        }),
      )
      .min(3)
      .max(5),
  })
  .superRefine((value, context) => {
    const totalWeight = value.components.reduce(
      (total, component) => total + component.weightPercent,
      0,
    );
    const uniqueSignals = new Set(value.components.map((component) => component.signalType));

    if (totalWeight !== 100) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Health score weights must add up to exactly 100.",
        path: ["components"],
      });
    }

    if (uniqueSignals.size !== value.components.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Each signal type can only appear once in the active config.",
        path: ["components"],
      });
    }

    for (const [index, component] of value.components.entries()) {
      if (component.direction === "HIGHER_IS_BETTER" && component.floorValue >= component.targetValue) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Higher-is-better metrics need floorValue lower than targetValue.",
          path: ["components", index, "floorValue"],
        });
      }

      if (component.direction === "LOWER_IS_BETTER" && component.floorValue <= component.targetValue) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Lower-is-better metrics need floorValue higher than targetValue.",
          path: ["components", index, "floorValue"],
        });
      }
    }
  });

// ⚠️ SENIOR NOTE: The sum-to-100 rule is a business invariant, not "just UI validation". If the API accepts bad totals, score math becomes misleading across every account.

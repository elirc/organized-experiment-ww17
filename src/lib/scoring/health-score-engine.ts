/*
 * What this file does:
 * Converts account signals plus the active config into a normalized health score and breakdown.
 * What calls it:
 * src/services/health-score-service.ts.
 * What it calls:
 * Shared domain types only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Baking score rules into UI code or route handlers, which makes it impossible to audit the calculation later.
 */

import type {
  Account,
  AccountHealthSnapshot,
  HealthScoreComponent,
  HealthScoreConfig,
  HealthStatus,
} from "@/lib/domain/models";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getRawValue(account: Account, component: HealthScoreComponent) {
  switch (component.signalType) {
    case "PRODUCT_USAGE":
      return account.usage30d;
    case "SUPPORT_TICKET_VOLUME":
      return account.supportTickets30d;
    case "NPS":
      return account.npsScore;
    case "CONTRACT_VALUE":
      return account.contractValue;
    case "ENGAGEMENT":
      return account.engagementScore30d;
  }
}

function normalize(rawValue: number, component: HealthScoreComponent) {
  if (component.direction === "HIGHER_IS_BETTER") {
    return clamp(
      ((rawValue - component.floorValue) / (component.targetValue - component.floorValue)) * 100,
      0,
      100,
    );
  }

  return clamp(
    ((component.floorValue - rawValue) / (component.floorValue - component.targetValue)) * 100,
    0,
    100,
  );
}

function deriveStatus(overallScore: number): HealthStatus {
  if (overallScore >= 75) {
    return "HEALTHY";
  }

  if (overallScore >= 50) {
    return "WATCHLIST";
  }

  return "AT_RISK";
}

export function calculateHealthSnapshot(
  account: Account,
  config: HealthScoreConfig,
): AccountHealthSnapshot {
  const breakdown = config.components
    .sort((left, right) => left.orderIndex - right.orderIndex)
    .map((component) => {
      const rawValue = getRawValue(account, component);
      const normalizedScore = normalize(rawValue, component);
      const weightedContribution = Number(
        ((normalizedScore * component.weightPercent) / 100).toFixed(2),
      );

      return {
        signalType: component.signalType,
        label: component.label,
        weightPercent: component.weightPercent,
        rawValue,
        normalizedScore: Number(normalizedScore.toFixed(2)),
        weightedContribution,
      };
    });

  const overallScore = Math.round(
    breakdown.reduce((total, item) => total + item.weightedContribution, 0),
  );

  return {
    id: `snapshot-${account.id}-${Date.now()}`,
    tenantId: account.tenantId,
    accountId: account.id,
    overallScore,
    status: deriveStatus(overallScore),
    calculatedAt: new Date().toISOString(),
    breakdown,
  };
}

// ⚠️ SENIOR NOTE: Score formulas are product behavior, not analytics garnish. A silent math change can trigger the wrong playbooks for hundreds of accounts.

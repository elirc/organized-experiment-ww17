/*
 * What this file does:
 * Owns renewal forecast reads and validates write-side attribution rules.
 * What calls it:
 * src/app/api/renewal-forecasts/route.ts.
 * What it calls:
 * The repository bundle plus account and playbook lookups.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Accepting any attributed action ID and accidentally connecting revenue outcomes to the wrong account.
 */

import type { TenantScopedContext, UpsertRenewalForecastInput } from "@/repositories/contracts";
import { getRepositoryBundle } from "@/repositories/repository-factory";
import { badRequest, notFound } from "@/lib/http/errors";
import { recordAuditLog } from "@/services/audit-log-service";

export async function listRenewalForecasts(context: TenantScopedContext) {
  const repositories = getRepositoryBundle();
  const [forecasts, accounts] = await Promise.all([
    repositories.renewalForecasts.listByTenant(context),
    repositories.accounts.listByTenant(context),
  ]);

  return forecasts.map((forecast) => ({
    ...forecast,
    accountName:
      accounts.find((account) => account.id === forecast.accountId)?.name ?? "Unknown account",
  }));
}

export async function upsertRenewalForecast(
  context: TenantScopedContext,
  input: UpsertRenewalForecastInput,
) {
  const repositories = getRepositoryBundle();
  const account = await repositories.accounts.getById(context, input.accountId);

  if (!account) {
    throw notFound(`Account ${input.accountId} was not found in this tenant.`);
  }

  if (input.attributedPlaybookRunId) {
    const playbookRun = await repositories.playbooks.getById(
      context,
      input.attributedPlaybookRunId,
    );

    if (!playbookRun) {
      throw notFound(
        `Playbook run ${input.attributedPlaybookRunId} was not found in this tenant.`,
      );
    }

    if (playbookRun.accountId !== input.accountId) {
      throw badRequest("A renewal forecast can only attribute a playbook from the same account.");
    }

    if (playbookRun.status !== "COMPLETED") {
      throw badRequest("Only completed playbooks can be attributed to renewal outcomes.");
    }
  }

  const forecast = await repositories.renewalForecasts.upsertByAccount(context, input);

  await recordAuditLog(context, {
    entityType: "renewal_forecast",
    entityId: forecast.id,
    action: "renewal_forecast.upserted",
    metadata: {
      accountId: input.accountId,
      status: input.status,
      attributedPlaybookRunId: input.attributedPlaybookRunId ?? null,
    },
  });

  return forecast;
}

// ⚠️ SENIOR NOTE: Attribution bugs are subtle but expensive. The same-account and completed-only checks prevent misleading churn or expansion reporting.

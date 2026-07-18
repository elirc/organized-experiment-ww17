/*
 * What this file does:
 * Creates playbook runs and enforces valid status transitions.
 * What calls it:
 * src/app/api/accounts/[accountId]/playbook-runs/route.ts and src/app/api/playbook-runs/[playbookRunId]/status/route.ts.
 * What it calls:
 * The repository bundle, audit log service, and account lookups for ownership checks.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating status updates like generic CRUD instead of as business transitions with allowed paths.
 */

import type {
  CreatePlaybookRunInput,
  TenantScopedContext,
  UpdatePlaybookStatusInput,
} from "@/repositories/contracts";
import { getRepositoryBundle } from "@/repositories/repository-factory";
import { badRequest, notFound } from "@/lib/http/errors";
import { recordAuditLog } from "@/services/audit-log-service";

const allowedTransitions: Record<string, string[]> = {
  TODO: ["IN_PROGRESS", "SKIPPED"],
  IN_PROGRESS: ["COMPLETED", "SKIPPED"],
  COMPLETED: [],
  SKIPPED: [],
};

export async function createPlaybookRun(
  context: TenantScopedContext,
  input: CreatePlaybookRunInput,
) {
  const repositories = getRepositoryBundle();
  const account = await repositories.accounts.getById(context, input.accountId);

  if (!account) {
    throw notFound(`Account ${input.accountId} was not found in this tenant.`);
  }

  const run = await repositories.playbooks.create(context, input);

  await recordAuditLog(context, {
    entityType: "playbook_run",
    entityId: run.id,
    action: "playbook_run.created",
    metadata: {
      accountId: input.accountId,
      type: input.type,
    },
  });

  return run;
}

export async function transitionPlaybookRunStatus(
  context: TenantScopedContext,
  playbookRunId: string,
  input: UpdatePlaybookStatusInput,
) {
  const repositories = getRepositoryBundle();
  const existing = await repositories.playbooks.getById(context, playbookRunId);

  if (!existing) {
    throw notFound(`Playbook run ${playbookRunId} was not found in this tenant.`);
  }

  const allowedNextStatuses = allowedTransitions[existing.status] ?? [];
  if (!allowedNextStatuses.includes(input.status)) {
    throw badRequest(
      `Invalid transition from ${existing.status} to ${input.status}.`,
      {
        currentStatus: existing.status,
        allowedNextStatuses,
      },
    );
  }

  const updated = await repositories.playbooks.updateStatus(context, playbookRunId, input);

  await recordAuditLog(context, {
    entityType: "playbook_run",
    entityId: updated.id,
    action: "playbook_run.status_changed",
    metadata: {
      from: existing.status,
      to: updated.status,
    },
  });

  return updated;
}

// ⚠️ SENIOR NOTE: Transition validation belongs here, not in the UI. Multiple clients can hit the same route, and only one layer should be authoritative.

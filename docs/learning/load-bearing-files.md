# Load-Bearing Files

## src/lib/middleware/with-route-contract.ts
- What it does: Centralizes session lookup, permission checks, tenant enforcement, body parsing, and error translation for App Router handlers.
- What calls it: Route files such as `src/app/api/accounts/route.ts`, `src/app/api/admin/health-score-config/route.ts`, and `src/app/api/playbook-runs/[playbookRunId]/status/route.ts`.
- What it calls: `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, and `src/lib/http/errors.ts`.
- What would break or become insecure if this file were wrong: A single missing check here would expose entire groups of endpoints to unauthorized access or malformed input.
- What a junior engineer would likely miswrite here: Reordering the logic so parsing or handler execution happens before auth and permission checks.

## src/lib/auth/session.ts
- What it does: Turns a cookie token into an authenticated session and creates demo sessions on login.
- What calls it: `src/lib/middleware/with-route-contract.ts` and the auth routes in `src/app/api/auth`.
- What it calls: `src/repositories/repository-factory.ts` and the mock credential validator in `src/repositories/mock/mock-repository-factory.ts`.
- What would break or become insecure if this file were wrong: Sessions could be forged, expired tokens could remain active, or platform users could drift into the wrong tenant context.
- What a junior engineer would likely miswrite here: Trusting cookie contents directly instead of hydrating through a server-side session record.

## src/services/health-score-service.ts
- What it does: Recalculates tenant-wide health snapshots from the active config and current account signals.
- What calls it: `src/services/account-service.ts`, `src/services/health-score-config-service.ts`, and `src/jobs/recalculate-tenant-health-scores.ts`.
- What it calls: `src/lib/scoring/health-score-engine.ts`, repository methods from `src/repositories/repository-factory.ts`, and `src/services/audit-log-service.ts`.
- What would break or become insecure if this file were wrong: Health scores would become stale, mathematically incorrect, or un-auditable after admin config changes.
- What a junior engineer would likely miswrite here: Computing scores inline in reads or routes instead of maintaining one authoritative recalculation path.

## src/lib/scoring/health-score-engine.ts
- What it does: Implements the pure normalization and weighting logic behind the health score.
- What calls it: `src/services/health-score-service.ts`.
- What it calls: Only domain types from `src/lib/domain/models.ts`.
- What would break or become insecure if this file were wrong: The product’s core signal-to-score behavior would drift from what admins think they configured.
- What a junior engineer would likely miswrite here: Hard-coding thresholds in the UI or forgetting that “lower is better” metrics invert the normalization math.

## src/services/playbook-service.ts
- What it does: Creates playbook runs and enforces valid status transitions.
- What calls it: `src/app/api/accounts/[accountId]/playbook-runs/route.ts` and `src/app/api/playbook-runs/[playbookRunId]/status/route.ts`.
- What it calls: Repository methods from `src/repositories/repository-factory.ts` and `src/services/audit-log-service.ts`.
- What would break or become insecure if this file were wrong: CSM workflow state would become inconsistent, and downstream attribution could point to impossible action histories.
- What a junior engineer would likely miswrite here: Treating status as a freeform field update instead of a transition with allowed edges.

## src/services/renewal-forecast-service.ts
- What it does: Reads renewal forecasts and validates forecast writes, especially action attribution rules.
- What calls it: `src/app/api/renewal-forecasts/route.ts`.
- What it calls: Account, playbook, and forecast repositories plus `src/services/audit-log-service.ts`.
- What would break or become insecure if this file were wrong: Revenue reporting could attribute churn or expansion to the wrong account or to incomplete work.
- What a junior engineer would likely miswrite here: Skipping the same-account and completed-only checks because the foreign key “looks valid enough.”

## src/repositories/repository-factory.ts
- What it does: Selects the active repository adapter for the whole application.
- What calls it: `src/lib/auth/session.ts`, every service file in `src/services`, and tests that reset the bundle.
- What it calls: `src/repositories/mock/mock-repository-factory.ts` and `src/repositories/prisma/prisma-repository-factory.ts`.
- What would break or become insecure if this file were wrong: Different parts of the app could read from different sources of truth or silently bypass the intended adapter.
- What a junior engineer would likely miswrite here: Letting services choose their own adapter instead of forcing the decision through one boundary.

## src/repositories/mock/mock-repository-factory.ts
- What it does: Implements the repository contracts with deterministic, tenant-scoped in-memory data.
- What calls it: `src/repositories/repository-factory.ts` and tests through the normal runtime path.
- What it calls: `src/repositories/mock/mock-data.ts` and the repository contracts in `src/repositories/contracts.ts`.
- What would break or become insecure if this file were wrong: The learning environment would hide tenant-isolation bugs instead of surfacing them early.
- What a junior engineer would likely miswrite here: Skipping tenant filters in the mock path because “real security only matters in Prisma.”

## src/repositories/prisma/prisma-account-repository.ts
- What it does: Shows the production-style Prisma query boundary for account reads and health snapshot persistence.
- What calls it: `src/repositories/prisma/prisma-repository-factory.ts`.
- What it calls: Prisma account and accountHealthSnapshot queries from `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Tenant leaks or incorrect includes would show the wrong child data on account screens.
- What a junior engineer would likely miswrite here: Assuming parent `tenantId` filters automatically protect child includes.

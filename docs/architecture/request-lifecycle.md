# Request Lifecycle

Request: List the tenant account portfolio for the dashboard
1. `src/hooks/use-accounts.ts` — fires `GET /api/accounts` with optional `search` and `status` query params
2. `src/app/api/accounts/route.ts` — parses the query params with `accountListFiltersSchema`
3. `src/lib/middleware/with-route-contract.ts` — resolves the session via `getCurrentSessionFromRequest()` and enforces `accounts:read`
4. `src/services/account-service.ts` — `listAccountPortfolio()` ensures health snapshots exist and delegates the portfolio read
5. `src/services/health-score-service.ts` — `recalculateTenantHealthScores()` runs first if no snapshots exist yet
6. `src/repositories/mock/mock-repository-factory.ts` or `src/repositories/prisma/prisma-account-repository.ts` — tenant-scoped account and snapshot queries execute
7. Returns `200` with `{ accounts: AccountSummary[] }`

Request: Publish a new health score config version and recalculate scores
1. `src/hooks/use-health-score-config.ts` — fires `POST /api/admin/health-score-config`
2. `src/app/api/admin/health-score-config/route.ts` — receives the config payload
3. `src/lib/middleware/with-route-contract.ts` — verifies the session, enforces `health-config:write`, and runs `healthScoreConfigSchema.parse()`
4. `src/services/health-score-config-service.ts` — `updateActiveHealthScoreConfig()` versions the config and triggers recalculation
5. `src/repositories/mock/mock-repository-factory.ts` or `src/repositories/prisma/prisma-health-config-repository.ts` — saves the new active config
6. `src/services/health-score-service.ts` — recomputes snapshots with `calculateHealthSnapshot()` from `src/lib/scoring/health-score-engine.ts`
7. `src/services/audit-log-service.ts` — records both the config update and recalculation audit events
8. Returns `200` with `{ config, snapshots }`

Request: Complete a playbook run
1. `src/hooks/use-account-detail.ts` — fires `PATCH /api/playbook-runs/[playbookRunId]/status`
2. `src/app/api/playbook-runs/[playbookRunId]/status/route.ts` — receives the transition request
3. `src/lib/middleware/with-route-contract.ts` — verifies the session, enforces `playbooks:write`, and parses the body with `updatePlaybookStatusSchema`
4. `src/services/playbook-service.ts` — `transitionPlaybookRunStatus()` loads the current run and checks the allowed transition map
5. `src/repositories/mock/mock-repository-factory.ts` or `src/repositories/prisma/prisma-playbook-repository.ts` — updates the tenant-scoped playbook record
6. `src/services/audit-log-service.ts` — records `playbook_run.status_changed`
7. Returns `200` with `{ playbookRun }`

Request: Reject a leadership user trying to update the health score config
1. `src/app/api/admin/health-score-config/route.ts` — receives `POST /api/admin/health-score-config`
2. `src/lib/middleware/with-route-contract.ts` — resolves the session with `getCurrentSessionFromRequest()`
3. `src/lib/auth/permissions.ts` — `hasPermission()` evaluates the leadership role against `health-config:write`
4. `src/lib/middleware/with-route-contract.ts` — rejects the request before the handler runs
5. Returns `403` with `{ error: { code: "FORBIDDEN", ... } }`

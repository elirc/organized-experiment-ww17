# Flow Traces

## Flow: Demo login and session bootstrap
1. `src/components/login-panel.tsx` — user submits the seeded persona form
2. `src/hooks/use-bootstrap.ts` — `loginMutation` fires `POST /api/auth/login`
3. `src/app/api/auth/login/route.ts` — route handler receives the body and delegates through `withRouteContract()`
4. `src/lib/middleware/with-route-contract.ts` — `loginSchema.parse()` validates the request body
5. `src/lib/auth/session.ts` — `createSessionForCredentials()` validates the user and creates a server-side session record
6. `src/repositories/repository-factory.ts` — selects the active repository adapter
7. `src/repositories/mock/mock-repository-factory.ts` — `users.getByEmail()` and `sessions.createSession()` execute
8. Returns `200` with `{ session }` and sets the `signaldesk_session` cookie

## Flow: Portfolio load with lazy first-time score calculation
1. `src/components/dashboard-app.tsx` — authenticated shell renders and calls `useAccounts()`
2. `src/hooks/use-accounts.ts` — fires `GET /api/accounts`
3. `src/app/api/accounts/route.ts` — route parses filters and creates the tenant-scoped service context
4. `src/lib/middleware/with-route-contract.ts` — `getCurrentSessionFromRequest()` verifies the session and `hasPermission()` enforces `accounts:read`
5. `src/services/account-service.ts` — `listAccountPortfolio()` checks whether snapshots exist yet
6. `src/services/health-score-service.ts` — `recalculateTenantHealthScores()` runs because no snapshots exist on first load
7. `src/lib/scoring/health-score-engine.ts` — `calculateHealthSnapshot()` computes weighted health for each account
8. `src/repositories/mock/mock-repository-factory.ts` — `accounts.replaceHealthSnapshots()` stores the recalculated snapshots
9. `src/repositories/mock/mock-repository-factory.ts` — `accounts.listAccountSummaries()` returns the portfolio rows
10. Returns `200` with `{ accounts }`

## Flow: Publish a new config version and recalculate all scores
1. `src/components/health-config-panel.tsx` — admin clicks `Publish config version`
2. `src/hooks/use-health-score-config.ts` — `updateConfigMutation` fires `POST /api/admin/health-score-config`
3. `src/app/api/admin/health-score-config/route.ts` — route receives the config update request
4. `src/lib/middleware/with-route-contract.ts` — validates auth, permission, tenant context, and `healthScoreConfigSchema`
5. `src/services/health-score-config-service.ts` — `updateActiveHealthScoreConfig()` versions the config
6. `src/repositories/mock/mock-repository-factory.ts` or `src/repositories/prisma/prisma-health-config-repository.ts` — `healthScoreConfigs.upsertActiveByTenant()` persists the new active config
7. `src/services/health-score-service.ts` — `recalculateTenantHealthScores()` recomputes snapshots from the new formula
8. `src/services/audit-log-service.ts` — `recordAuditLog()` logs both config and recalculation events
9. Returns `200` with `{ config, snapshots }`

## Flow: Reject an invalid playbook status transition
1. `src/components/account-detail-panel.tsx` — user clicks a playbook status action
2. `src/hooks/use-account-detail.ts` — `updatePlaybookStatusMutation` fires `PATCH /api/playbook-runs/[playbookRunId]/status`
3. `src/app/api/playbook-runs/[playbookRunId]/status/route.ts` — route receives the transition payload
4. `src/lib/middleware/with-route-contract.ts` — verifies `playbooks:write` and runs `updatePlaybookStatusSchema.parse()`
5. `src/services/playbook-service.ts` — `transitionPlaybookRunStatus()` loads the current run and compares the target state against `allowedTransitions`
6. `src/lib/http/errors.ts` — `badRequest()` produces the domain rejection
7. `src/lib/middleware/with-route-contract.ts` — catches `AppError` and translates it into JSON
8. Returns `400` with `{ error: { code: "BAD_REQUEST", ... } }`

## Flow: Save a renewal forecast with attributed CSM action
1. `src/components/renewal-forecast-panel.tsx` — user submits the selected account forecast form
2. `src/hooks/use-renewal-forecasts.ts` — `upsertForecastMutation` fires `POST /api/renewal-forecasts`
3. `src/app/api/renewal-forecasts/route.ts` — route receives the forecast request
4. `src/lib/middleware/with-route-contract.ts` — verifies `renewals:write` and runs `upsertRenewalForecastSchema.parse()`
5. `src/services/renewal-forecast-service.ts` — `upsertRenewalForecast()` checks that the account exists
6. `src/services/renewal-forecast-service.ts` — `upsertRenewalForecast()` loads the attributed playbook and verifies same-account plus `COMPLETED` status
7. `src/repositories/mock/mock-repository-factory.ts` or `src/repositories/prisma/prisma-renewal-forecast-repository.ts` — `renewalForecasts.upsertByAccount()` persists the forecast
8. `src/services/audit-log-service.ts` — `recordAuditLog()` captures the commercial change
9. Returns `200` with `{ forecast }`

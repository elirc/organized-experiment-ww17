# Flow Traces

## Flow: Demo login and session bootstrap
1. `src/components/login-panel.tsx` — user submits the seeded persona form
2. `src/hooks/use-bootstrap.ts` — `loginMutation` fires `POST /api/auth/login`
3. `src/app/api/auth/login/route.ts` — route handler receives the body and delegates through `withRouteContract()`
4. `src/lib/middleware/with-route-contract.ts` — `loginSchema.parse()` validates the request body
5. `src/lib/auth/session.ts` — `createSessionForCredentials()` validates the user and creates a server-side session record
6. `src/repositories/repository-factory.ts` — selects the active repository adapter
7. `src/repositories/mock/mock-repository-factory.ts` — `users.getByEmail()` and `sessions.createSession()` execute
8. Returns `200` with `{ session }` and sets the `signaldesk_session` cookie (`src/app/api/auth/login/route.ts:21-33`)

Verified details: the password check is `validateDemoPassword()` from the mock adapter in both data modes (`src/lib/auth/session.ts:15,79`). The submitted `tenantId` is ignored for users who have a home tenant (`session.ts:83`). The response body includes the session `token` (`login/route.ts:21`), which is the same value as the `httpOnly` cookie, so client JavaScript can read it anyway. That weakens the point of `httpOnly` and is worth removing. A wrong password throws `unauthorized()` inside the handler, which is subject to the unawaited-handler issue described in the invalid-transition flow below.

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
6. `src/lib/http/errors.ts:31-33` — `badRequest()` produces the domain rejection, thrown at `src/services/playbook-service.ts:68-74` with `{ currentStatus, allowedNextStatuses }` as details
7. `src/lib/middleware/with-route-contract.ts:65-78` — the intent is that the `catch` on line 66 sees the `AppError` and translates it into JSON. In the code as written it does not: line 65 is `return handler(...)` without `await`, so the rejection leaves the wrapper untouched
8. Intended result: `400` with `{ error: { code: "BAD_REQUEST", message: "Invalid transition from IN_PROGRESS to TODO.", details: {...} } }`. Actual result: the error reaches Next.js as an unhandled route error (a 500 without this envelope). See `docs/architecture/request-lifecycle.md` for the full table and the one-word fix

Note that the UI only ever offers the forward edge (`nextAction()` in `src/components/account-detail-panel.tsx:65-73` maps `TODO` to Start and `IN_PROGRESS` to Complete, with no Skip button), and the button is disabled while a mutation is pending (`:242`). In practice you reach this flow by sending the request yourself, or from two tabs acting on a stale view; see "Concurrency notes" in `request-lifecycle.md`. The UI also hard-codes the completion outcome text ("Outcome captured via demo completion.", `:249-251`, string on line 250) to satisfy the `COMPLETED requires outcome` rule in `src/lib/validation/playbook-schemas.ts:21-27`.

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

Verified details for this flow: the schema allows `attributedPlaybookRunId` to be omitted, `null`, or a non-empty string (`src/lib/validation/renewal-schemas.ts:21`); the route overwrites `updatedByUserId` with the session user (`src/app/api/renewal-forecasts/route.ts:43-46`), so a client cannot spoof it; the three rejection branches are at `renewal-forecast-service.ts:48-52` (404), `:54-56` (wrong account, 400), and `:58-60` (not completed, 400). The 400/404 status codes are subject to the unawaited-handler issue described above.

## Flow: Logout

1. `src/components/dashboard-app.tsx` — the sign-out control calls `logoutMutation`
2. `src/hooks/use-bootstrap.ts:62-76` — fires `POST /api/auth/logout`, then invalidates five query keys
3. `src/app/api/auth/logout/route.ts:18-22` — a plain handler, not wrapped; reads the cookie and deletes the server session if present
4. `logout/route.ts:24-33` — always returns `200 { success: true }` and expires the cookie
5. Next bootstrap read: `src/app/api/bootstrap/route.ts:18-21` returns `session: null`, and the login panel renders

## Flow: First portfolio read, with real numbers

Running a copy of `calculateHealthSnapshot()` (`src/lib/scoring/health-score-engine.ts:67-103`) against the Acme v1 config (`mock-data.ts:103-107`) under `node --test` gives:

| Signal (weight) | Northwind raw | Normalized | Contribution | Horizon raw | Normalized | Contribution |
| --- | --- | --- | --- | --- | --- | --- |
| Product Usage (30) | 41 | 30 | 9 | 84 | 91.43 | 27.43 |
| Support Load (20, lower is better) | 14 | 0 (clamped) | 0 | 2 | 90.91 | 18.18 |
| NPS (20) | 3 | 30 | 6 | 9 | 90 | 18 |
| Revenue Exposure (15) | 120000 | 100 | 15 | 64000 | 44 | 6.6 |
| Engagement (15) | 28 | 22.5 | 3.38 | 88 | 97.5 | 14.63 |
| **Overall** | | | **33, AT_RISK** | | | **85, HEALTHY** |

Two things to notice. First, each contribution is rounded to two decimals before summing (`health-score-engine.ts:76-78`), and the overall is rounded after (`:90-92`), so the displayed breakdown always adds up to within 0.5 of the overall. Second, `CONTRACT_VALUE` is configured as higher-is-better, so the biggest contract earns full marks for "Revenue Exposure". That is a product decision encoded in seed data, not in code. A team that means "exposure" as risk would flip the direction.

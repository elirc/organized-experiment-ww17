# Guided Reading Path

## Step 1 — src/app/page.tsx
**Why read this:** It shows the smallest possible App Router entrypoint and establishes that page files are not where the product logic lives.
**What to look for:** The page immediately delegates to `DashboardApp`, which is the signal that orchestration belongs elsewhere.
**What to trace:** `src/app/page.tsx` calls `src/components/dashboard-app.tsx`, and nothing meaningful calls back into the page.
**What a junior would likely miss:** A clean page file is a design choice, not “missing code.”

## Step 2 — src/components/dashboard-app.tsx
**Why read this:** This is the client-side composition root for the dashboard.
**What to look for:** How it connects `useBootstrap`, `useAccounts`, `useAccountDetail`, `useHealthScoreConfig`, and `useRenewalForecasts` without embedding business rules.
**What to trace:** It calls hooks in `src/hooks/*` and renders `src/components/portfolio-panel.tsx`, `src/components/account-detail-panel.tsx`, `src/components/health-config-panel.tsx`, and `src/components/renewal-forecast-panel.tsx`.
**What a junior would likely miss:** The selected account is derived from loaded data instead of being forced through effect-driven sync code.

## Step 3 — src/hooks/use-bootstrap.ts
**Why read this:** It is the clearest example of React Query managing auth-shaped client state.
**What to look for:** Query invalidation after login/logout and how the hook avoids pushing auth behavior into presentational components.
**What to trace:** It calls `src/lib/http/api-client.ts` and the auth routes under `src/app/api/auth/*`; `src/components/dashboard-app.tsx` calls it.
**What a junior would likely miss:** Session freshness is a cache invalidation problem, not a boolean state toggle.

## Step 4 — src/app/api/accounts/route.ts
**Why read this:** It is the canonical thin route in this codebase.
**What to look for:** Query parsing, route-wrapper usage, and the absence of business logic in the handler itself.
**What to trace:** The route is called by `src/hooks/use-accounts.ts`, calls `src/lib/middleware/with-route-contract.ts`, and then calls `src/services/account-service.ts`.
**What a junior would likely miss:** Even query-string filters deserve a validation boundary.

## Step 5 — src/lib/middleware/with-route-contract.ts
**Why read this:** It is the main request boundary abstraction for auth, permissions, validation, and error translation.
**What to look for:** The order of operations: session resolution, permission check, tenant requirement, Zod parse, handler execution.
**What to trace:** API route files in `src/app/api/**/route.ts` call it; it calls `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, and `src/lib/http/errors.ts`.
**What a junior would likely miss:** A reusable route wrapper is not “magic”; it is how you make security reviewable.

## Step 6 — src/lib/auth/session.ts
**Why read this:** It explains how a request becomes an authenticated, tenant-aware session.
**What to look for:** `getCurrentSessionFromRequest()`, `createSessionForCredentials()`, and the platform-admin tenant-context rule.
**What to trace:** Called by `src/lib/middleware/with-route-contract.ts` and `src/app/api/auth/*`; calls `src/repositories/repository-factory.ts`.
**What a junior would likely miss:** Cookie presence alone is not auth; the server-side session lookup is the real verification step.

## Step 7 — src/services/account-service.ts
**Why read this:** It shows service-layer orchestration without collapsing into a “god service.”
**What to look for:** `listAccountPortfolio()` lazy-bootstrap behavior and `getAccountDetail()` assembling a dashboard view model from multiple repositories.
**What to trace:** Called by `src/app/api/accounts/route.ts` and `src/app/api/accounts/[accountId]/route.ts`; calls `src/services/health-score-service.ts` and repository methods.
**What a junior would likely miss:** Aggregating a response shape is still business logic ownership, not something the route should do.

## Step 8 — src/services/health-score-service.ts
**Why read this:** It is the core domain behavior for turning raw account signals into health snapshots.
**What to look for:** How it reads accounts plus the active config, delegates scoring math, persists snapshots, and records an audit event.
**What to trace:** Called by `src/services/account-service.ts`, `src/services/health-score-config-service.ts`, and `src/jobs/recalculate-tenant-health-scores.ts`; calls `src/lib/scoring/health-score-engine.ts`.
**What a junior would likely miss:** Score recomputation is a workflow with side effects, not a helper function sprinkled into reads.

## Step 9 — src/lib/scoring/health-score-engine.ts
**Why read this:** It is the pure scoring core and the best place to study how configurable formulas stay type-safe.
**What to look for:** Signal extraction, normalization by direction, weighted contribution math, and status thresholds.
**What to trace:** Called by `src/services/health-score-service.ts`; calls only domain types from `src/lib/domain/models.ts`.
**What a junior would likely miss:** The payoff of a pure domain function is testability and auditability, not just “clean code.”

## Step 10 — src/services/playbook-service.ts
**Why read this:** It demonstrates the difference between CRUD and workflow transitions.
**What to look for:** `allowedTransitions`, the transition guard in `transitionPlaybookRunStatus()`, and audit logging after state change.
**What to trace:** Called by `src/app/api/accounts/[accountId]/playbook-runs/route.ts` and `src/app/api/playbook-runs/[playbookRunId]/status/route.ts`; calls repository methods and `src/services/audit-log-service.ts`.
**What a junior would likely miss:** PATCH endpoints often need explicit transition rules, not blind field updates.

## Step 11 — src/services/renewal-forecast-service.ts
**Why read this:** It shows a second kind of business rule: attribution integrity instead of status integrity.
**What to look for:** Same-account attribution checks and the completed-playbook requirement before a forecast can point at an action.
**What to trace:** Called by `src/app/api/renewal-forecasts/route.ts`; calls account and playbook repository methods plus `src/services/audit-log-service.ts`.
**What a junior would likely miss:** Referential integrity across entities is often business logic, not just schema design.

## Step 12 — src/repositories/mock/mock-repository-factory.ts
**Why read this:** It makes tenant scoping visible without hiding behind ORM syntax.
**What to look for:** `assertTenantScope()`, how account summaries are assembled, and how the mock path still obeys the same contracts as the Prisma path.
**What to trace:** Called by `src/repositories/repository-factory.ts`; mirrors the repository methods used by all service files.
**What a junior would likely miss:** Demo adapters should train the same habits as production adapters, especially around data isolation.

## Step 13 — src/repositories/prisma/prisma-playbook-repository.ts
**Why read this:** It is the one place where the Prisma adapter is weaker than the mock adapter, and the file's own senior note admits it.
**What to look for:** `updateStatus()` at lines 87-114 updates `where: { id }` and only afterwards compares `row.tenantId` with `context.tenantId` (lines 97-99). Compare the mock version (`mock-repository-factory.ts:191-201`), which refuses before mutating.
**What to trace:** Called only from `transitionPlaybookRunStatus()` (`src/services/playbook-service.ts:77`), which has already done a tenant-scoped `getById()` at line 60. That is why the route is safe today.
**What a junior would likely miss:** "We check the tenant" and "we check the tenant before writing" are different guarantees. A repository should be safe on its own, because the next service to call it may forget the pre-check.

## Step 14 — src/tests/platform-behavior.test.ts
**Why read this:** It shows which risks the author considered most important, and, by omission, which ones were left untested.
**What to look for:** The two resets in `beforeEach` (lines 12-15); that only the first test (lines 17-82) goes through `withRouteContract()`; and that the transition test (lines 121-138) calls the service directly.
**What to trace:** Follow the transition test's failure path into `with-route-contract.ts:65` and ask what HTTP status a real client would get. `docs/architecture/request-lifecycle.md` has the answer.
**What a junior would likely miss:** A test at the service layer can be green while the HTTP behavior it describes is broken.

## Line anchors for each step

| Step | File | Read these lines first |
| --- | --- | --- |
| 1 | `src/app/page.tsx` | 14-16 |
| 2 | `src/components/dashboard-app.tsx` | 41-62 (state, derived selection, hook wiring), 128 (sign-out) |
| 3 | `src/hooks/use-bootstrap.ts` | 40-43 (query), 45-76 (login and logout mutations) |
| 4 | `src/app/api/accounts/route.ts` | 17-37 |
| 5 | `src/lib/middleware/with-route-contract.ts` | 44-65 (happy path), 66-101 (error mapping) |
| 6 | `src/lib/auth/session.ts` | 21-39 (hydrate), 41-54 (verify), 71-108 (login) |
| 7 | `src/services/account-service.ts` | 17-30, 32-61 |
| 8 | `src/services/health-score-service.ts` | 17-38 |
| 9 | `src/lib/scoring/health-score-engine.ts` | 39-53 (normalize), 55-65 (status), 67-103 (snapshot) |
| 10 | `src/services/playbook-service.ts` | 21-26, 54-90 |
| 11 | `src/services/renewal-forecast-service.ts` | 31-77 |
| 12 | `src/repositories/mock/mock-repository-factory.ts` | 60-65, 101-136, 191-201 |
| 13 | `src/repositories/prisma/prisma-playbook-repository.ts` | 87-118 |
| 14 | `src/tests/platform-behavior.test.ts` | 11-151 |

## Reading checks

After each block of steps, you should be able to answer these without looking. Answers are in the code at the cited lines.

1. After steps 1-3: which query keys does a successful login invalidate? (`use-bootstrap.ts:52-58`, five keys)
2. After steps 4-6: what does a request with an expired cookie get on `GET /api/accounts`, and why is the expired session row deleted? (`session.ts:29-31`, then `with-route-contract.ts:48-50`)
3. After step 6: if Morgan logs in and submits `tenantId: "tenant-orbit"`, which tenant does the session get? (`session.ts:83`: `tenant-acme`, the home tenant wins)
4. After steps 7-9: why does the very first portfolio read write audit rows? (`account-service.ts:24-27` calls recalculation, which audits at `health-score-service.ts:27-35`)
5. After step 9: what is Northwind's overall score under Acme v1? (33, `AT_RISK`; worked in `flow-traces.md`)
6. After step 10: which statuses are terminal? (`COMPLETED` and `SKIPPED`, `playbook-service.ts:24-25`)
7. After step 11: can a forecast attribute a `SKIPPED` playbook? (No; only `COMPLETED`, `renewal-forecast-service.ts:58-60`)
8. After steps 12-13: which adapter mutates before checking the tenant? (Prisma, `prisma-playbook-repository.ts:88-99`)

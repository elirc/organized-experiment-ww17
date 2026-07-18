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

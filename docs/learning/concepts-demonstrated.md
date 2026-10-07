# Concepts Demonstrated

## Service layer
Where to look: `src/services/account-service.ts` — `listAccountPortfolio()` and `getAccountDetail()` own response assembly and orchestration instead of the route files doing that work.
Also see: `src/services/playbook-service.ts` for a workflow-oriented service instead of a read-model service.
Risk if wrong: Routes become bloated, rules get duplicated, and reviewers cannot tell where product behavior actually lives.

## Repository pattern
Where to look: `src/repositories/contracts.ts` — the repository interfaces define the persistence boundary the services depend on.
Also see: `src/repositories/repository-factory.ts` for adapter selection and `src/repositories/prisma/prisma-account-repository.ts` for a concrete production-style implementation.
Risk if wrong: Service logic becomes coupled to Prisma or mock shapes, making testing and future data-source changes painful.

## Zod validation boundary
Where to look: `src/lib/validation/health-score-schemas.ts` — `healthScoreConfigSchema` enforces cross-row invariants like weight totals and unique signal types.
Also see: `src/lib/middleware/with-route-contract.ts` for where `.parse()` happens before business logic runs.
Risk if wrong: Invalid payloads slip into services and persistence, creating subtle business bugs that no one can explain later.

## Auth/session flow
Where to look: `src/lib/auth/session.ts` — `createSessionForCredentials()` and `getCurrentSessionFromRequest()` convert demo credentials and cookies into an authenticated session.
Also see: `src/app/api/auth/login/route.ts` for cookie issuance.
Risk if wrong: Requests can become authenticated based on untrusted client state or expired tokens.

## Role-based access control
Where to look: `src/lib/auth/permissions.ts` — `rolePermissions` plus `hasPermission()` is the reviewable RBAC map.
Also see: `src/lib/middleware/with-route-contract.ts` for where route-level permission checks actually fire.
Risk if wrong: Sensitive routes such as health config mutation or internal job execution can be exposed to read-only users.

## Multi-tenancy
Where to look: `src/repositories/mock/mock-repository-factory.ts` — `assertTenantScope()` is the clearest tenant filter in the runnable adapter.
Also see: `src/repositories/prisma/prisma-account-repository.ts` for explicit `tenantId` filters on the Prisma path, and `src/lib/auth/session.ts` for platform-admin tenant-context handling.
Risk if wrong: Cross-tenant data leaks become the highest-severity class of product failure in the system.

## Status and state transitions
Where to look: `src/services/playbook-service.ts` — `allowedTransitions` and `transitionPlaybookRunStatus()` show explicit workflow rules.
Also see: `src/lib/validation/playbook-schemas.ts` for request-shape validation before the transition logic runs.
Risk if wrong: Playbooks can move into impossible states, breaking operational trust and downstream attribution.

## Audit logging
Where to look: `src/services/audit-log-service.ts` — `recordAuditLog()` writes a consistent tenant-scoped audit row shape.
Also see: `src/services/health-score-config-service.ts`, `src/services/playbook-service.ts`, and `src/services/renewal-forecast-service.ts` for concrete mutation paths that call it.
Risk if wrong: Incident review, change attribution, and compliance evidence all become unreliable.

## Background job design
Where to look: `src/jobs/recalculate-tenant-health-scores.ts` — `runRecalculateHealthJob()` provides a queue-ready wrapper around recalculation.
Also see: `src/app/api/admin/jobs/recalculate-health/route.ts` for the current synchronous entrypoint and `src/services/health-score-service.ts` for the actual job body.
Risk if wrong: Recalculation logic becomes trapped inside routes and hard to move into async infrastructure later.

## Configurable scoring engine
Where to look: `src/lib/scoring/health-score-engine.ts` — `calculateHealthSnapshot()` applies direction-aware normalization and weighting.
Also see: `prisma/schema.prisma` (`HealthScoreConfig` and `HealthScoreComponent`) for the schema design behind that calculation.
Risk if wrong: The product’s primary signal loses credibility because the visible formula and stored results diverge.

## Explicit request boundary
Where to look: `src/lib/middleware/with-route-contract.ts` — the wrapper decides when a request is authenticated, validated, and allowed to continue.
Also see: `src/app/api/accounts/route.ts` for a thin route using that boundary cleanly.
Risk if wrong: Security and validation rules become scattered, inconsistent, and hard to audit.

## Line anchors for the concepts above

| Concept | Primary anchor | Supporting anchor |
| --- | --- | --- |
| Service layer | `src/services/account-service.ts:17-30` (`listAccountPortfolio`) | `account-service.ts:32-61` (`getAccountDetail`) |
| Repository pattern | `src/repositories/contracts.ts:63-140` | `src/repositories/repository-factory.ts:18-30` |
| Zod validation boundary | `src/lib/validation/health-score-schemas.ts:15-73` | `src/lib/middleware/with-route-contract.ts:61-63,80-91` |
| Auth/session flow | `src/lib/auth/session.ts:41-54,71-108` | `src/app/api/auth/login/route.ts:17-35` |
| RBAC | `src/lib/auth/permissions.ts:14-48` | `with-route-contract.ts:47-55` |
| Multi-tenancy | `src/repositories/mock/mock-repository-factory.ts:60-65` | `src/repositories/prisma/prisma-account-repository.ts:19-37` |
| State transitions | `src/services/playbook-service.ts:21-26,54-90` | `src/lib/validation/playbook-schemas.ts:15-28` |
| Audit logging | `src/services/audit-log-service.ts:15-37` | calls at `health-score-config-service.ts:28`, `health-score-service.ts:27`, `playbook-service.ts:41,79`, `renewal-forecast-service.ts:65` |
| Background job | `src/jobs/recalculate-tenant-health-scores.ts:15-17` | `src/app/api/admin/jobs/recalculate-health/route.ts:16-30` |
| Scoring engine | `src/lib/scoring/health-score-engine.ts:39-103` | `prisma/schema.prisma:119-140` |

Two caveats the concept list above glosses over:

- **Zod boundary:** the claim "invalid payloads are rejected before business logic" holds for request bodies. The account-list query string is parsed inside the handler (`src/app/api/accounts/route.ts:22`), outside the wrapper's effective error mapping, so a bad `status` value surfaces as a server error, not `400`.
- **Audit logging:** every audit call runs after the data write and outside any transaction. If the audit insert fails, the mutation has already happened and the caller sees an error for a change that did persist. The senior note at `audit-log-service.ts:26` asks for loud failure, which this provides, but not atomicity.

## Async error propagation (a negative example)
Where to look: `src/lib/middleware/with-route-contract.ts:65` — `return handler(...)` inside `try` without `await`.
Also see: `docs/architecture/request-lifecycle.md` for the table of which errors are mapped and which escape.
Risk if wrong: Every typed `AppError` thrown by a service loses its status code at the HTTP boundary. This is the most consequential bug in the codebase, and it is one keyword long.

## Check-then-act concurrency (absent by design, worth learning)
Where to look: `src/services/playbook-service.ts:60-77` reads, checks, then writes without a condition. `src/repositories/prisma/prisma-health-config-repository.ts:48-62` computes the next version outside its transaction.
Also see: `src/repositories/prisma/prisma-account-repository.ts:136-151` for the one place a Prisma `$transaction` is used for atomic replace.
Risk if wrong: Two users acting on the same playbook, or publishing configs at the same moment, produce double audits or duplicate version numbers.

## Cache invalidation as product behavior
Where to look: `src/hooks/use-account-detail.ts:72-78` — a status change invalidates detail, the account list (active playbook counts), and renewal forecasts (attribution eligibility).
Also see: `src/hooks/use-health-score-config.ts:39-45` and `src/hooks/use-bootstrap.ts:51-59` (login invalidates five query keys).
Risk if wrong: The server is correct but the screen is stale, which users report as "the score didn't update".

## Derived state instead of effects
Where to look: `src/components/dashboard-app.tsx:46-54` — `selectedAccountId` is computed from the stored choice and the loaded list during render, with no `useEffect` sync.
Also see: `src/components/login-panel.tsx:37-38` for simple initial-state seeding from props.
Risk if wrong: Effect-driven sync produces flicker and stale selections after filters change.

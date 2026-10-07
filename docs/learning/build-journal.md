# Build Journal

## Stage 1 — Architecture and tenancy choice
Built: the project shape, stack choice, tenancy model, and request boundary plan.
Decision: include first-class multi-tenancy because this product category is realistically sold as SaaS and tenant leaks would be catastrophic.
Why: the code now carries tenant context through `src/lib/auth/session.ts`, `src/repositories/contracts.ts`, and the repository adapters instead of pretending tenancy can be bolted on later.

## Stage 2 — Domain model and repository boundary
Built: `prisma/schema.prisma`, `src/lib/domain/models.ts`, `src/repositories/contracts.ts`, `src/repositories/repository-factory.ts`, and both repository adapters.
Decision: use Prisma plus repositories plus services, with a mock adapter as the default runtime.
Why: `src/repositories/prisma/*` shows real production query shapes while `src/repositories/mock/mock-repository-factory.ts` keeps the project runnable without external setup.

## Stage 3 — Auth, RBAC, and request contract
Built: `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, `src/lib/middleware/with-route-contract.ts`, and the auth/bootstrap routes.
Decision: enforce auth and RBAC in a route wrapper instead of inside each API file.
Why: thin routes such as `src/app/api/accounts/route.ts` and `src/app/api/admin/health-score-config/route.ts` stay reviewable because the security boundary is centralized.

## Stage 4 — Core product workflows
Built: account portfolio reads, health score recalculation, health config versioning, playbook creation/transitions, renewal forecasts, and audit logging.
Decision: treat scoring, playbooks, and forecasts as service-owned workflows instead of generic CRUD.
Why: the important rules live in `src/services/health-score-service.ts`, `src/services/playbook-service.ts`, and `src/services/renewal-forecast-service.ts`, not in components or routes.

## Stage 5 — Client shell and React Query integration
Built: `src/components/dashboard-app.tsx`, dashboard panels, and hooks in `src/hooks/*`.
Decision: keep hooks responsible for network concerns and keep components mostly presentational.
Why: the UI remains thin while the API/service layer stays authoritative for permissions, validation, and state changes.

## Stage 6 — Tests and code-anchored docs
Built: focused Vitest coverage in `src/tests/platform-behavior.test.ts` and the architecture/learning docs under `docs/`.
Decision: keep tests light but pointed at auth, validation, transition integrity, and tenant isolation.
Why: those are the highest-risk backend failures for this product shape, and they map directly to the most important code paths.

## Major Decisions

### Decision: include multi-tenancy now
Why it matters: the product stores sensitive account health, operational workflows, and renewal data that must never cross customer boundaries.
Options:
1. Single-tenant now, tenancy later
Pros: less code up front
Cons: later retrofit touches auth, repositories, services, and tests at once
Likely future pain: hidden single-tenant assumptions across every query
2. UI-only tenant switching, weak backend scoping
Pros: easy demo
Cons: dangerously unrealistic and easy to leak data
Likely future pain: security rewrites under pressure
3. First-class tenant context from session to repository
Pros: explicit isolation, realistic SaaS design, reviewable scoping
Cons: more upfront plumbing
Likely future pain: moderate complexity, but localized
Choice: option 3
Why this won: `src/lib/auth/session.ts`, `src/repositories/contracts.ts`, and repository implementations already align around `tenantId`, so the app teaches the right backend habit from day one.
Junior/mid/senior differences: a junior may optimize for less plumbing, a mid-level engineer notices retrofitting cost, and a senior engineer focuses immediately on data leak blast radius.

### Decision: Prisma plus repositories plus services
Why it matters: health scoring and workflow rules need a stable home outside UI code and route files.
Options:
1. Direct Prisma calls inside routes
Pros: fewer files
Cons: duplicated auth, validation, and business logic
Likely future pain: hard reviews, inconsistent rules
2. Prisma plus services only
Pros: better rule placement
Cons: query shapes and tenant scoping still spread across services
Likely future pain: data access coupling
3. Prisma plus repositories plus services
Pros: clear boundaries, tenant filters live near queries, service logic stays focused
Cons: more structural overhead
Likely future pain: more files to navigate, but easier reasoning
Choice: option 3
Why this won: `src/repositories/contracts.ts`, `src/services/*`, and `src/repositories/prisma/*` make each layer’s job reviewable and testable.
Junior/mid/senior differences: a junior sees “extra ceremony,” a mid-level engineer sees reduced duplication, and a senior engineer sees a safer long-term review surface.

### Decision: route wrapper for auth, permissions, and validation
Why it matters: security and validation bugs often come from one endpoint being the inconsistent exception.
Options:
1. Inline checks in every route
Pros: obvious locally
Cons: repetitive and easy to miss
Likely future pain: drift between endpoints
2. Global middleware only
Pros: one place to run code
Cons: request-body validation and route-specific permissions still need another abstraction
Likely future pain: coarse-grained checks with route-specific gaps
3. A typed route contract wrapper
Pros: route-local declaration with centralized behavior
Cons: one more abstraction to learn
Likely future pain: low if kept simple
Choice: option 3
Why this won: `src/lib/middleware/with-route-contract.ts` lets routes say what they need while keeping the enforcement code in one file.
Junior/mid/senior differences: a junior may prefer inline logic, a mid-level engineer sees reuse value, and a senior engineer sees auditability and fewer security exceptions.

## PR Slices

### Slice 1 — Multi-tenant domain model and repository contracts
Purpose: establish the schema, shared domain types, and the adapter boundary every later module depends on.
Novel logic files: `prisma/schema.prisma`, `src/lib/domain/models.ts`, `src/repositories/contracts.ts`, `src/repositories/repository-factory.ts`, `src/repositories/mock/mock-repository-factory.ts`, `src/repositories/prisma/prisma-account-repository.ts`
Reviewer checks:
- Verify tenant-owned models in `prisma/schema.prisma` all carry `tenantId` and relations that make sense.
- Verify `src/repositories/contracts.ts` keeps services free from ORM-specific types.
- Verify `src/repositories/mock/mock-repository-factory.ts` scopes every tenant-owned lookup by tenant. Most reads go through `assertTenantScope()` (line 60); the health-config methods (lines 139, 146) and `replaceHealthSnapshots()` (line 133) compare `tenantId` inline instead, and `auditLogs.create()` (line 241) ignores the context entirely.
Junior reviewer miss: approving the mock adapter without checking that it enforces the same tenant rules as the Prisma path.

### Slice 2 — Auth, RBAC, and route boundary
Purpose: make every API route pass through a centralized auth and validation gate.
Novel logic files: `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, `src/lib/middleware/with-route-contract.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/bootstrap/route.ts`
Reviewer checks:
- Verify `createSessionForCredentials()` in `src/lib/auth/session.ts` requires tenant context for platform admins.
- Verify `rolePermissions` in `src/lib/auth/permissions.ts` matches product expectations.
- Verify `withRouteContract()` in `src/lib/middleware/with-route-contract.ts` runs permission checks before route handlers.
Junior reviewer miss: focusing on the happy-path login flow and missing how unauthorized requests are rejected.

### Slice 3 — Health scoring and account portfolio reads
Purpose: implement the core product value of configurable scoring plus operational portfolio visibility.
Novel logic files: `src/lib/scoring/health-score-engine.ts`, `src/services/health-score-service.ts`, `src/services/account-service.ts`, `src/services/health-score-config-service.ts`, `src/app/api/accounts/route.ts`, `src/app/api/admin/health-score-config/route.ts`
Reviewer checks:
- Verify normalization math in `calculateHealthSnapshot()` inside `src/lib/scoring/health-score-engine.ts`.
- Verify `updateActiveHealthScoreConfig()` in `src/services/health-score-config-service.ts` versions configs instead of mutating in place.
- Verify `listAccountPortfolio()` in `src/services/account-service.ts` does not skip tenant context when triggering recalculation.
Junior reviewer miss: approving the config update flow without asking how stale health snapshots are refreshed.

### Slice 4 — Playbooks, forecasts, and auditability
Purpose: turn account risk into governed action and commercial tracking.
Novel logic files: `src/services/playbook-service.ts`, `src/services/renewal-forecast-service.ts`, `src/services/audit-log-service.ts`, `src/app/api/playbook-runs/[playbookRunId]/status/route.ts`, `src/app/api/renewal-forecasts/route.ts`
Reviewer checks:
- Verify `allowedTransitions` and transition validation in `src/services/playbook-service.ts`.
- Verify attribution rules in `src/services/renewal-forecast-service.ts` enforce same-account and completed-only constraints.
- Verify mutation paths call `recordAuditLog()` after successful writes.
Junior reviewer miss: treating audit logging as optional because the main data write already succeeded.

### Slice 5 — Client shell, tests, and teaching docs
Purpose: expose the workflows through a thin React shell and document how to read the codebase.
Novel logic files: `src/components/dashboard-app.tsx`, `src/hooks/use-account-detail.ts`, `src/tests/platform-behavior.test.ts`, `docs/architecture/request-lifecycle.md`, `docs/learning/flow-traces.md`
Reviewer checks:
- Verify `src/components/dashboard-app.tsx` orchestrates hooks without re-implementing backend rules.
- Verify `src/hooks/use-account-detail.ts` invalidates both detail and list queries after mutations.
- Verify `src/tests/platform-behavior.test.ts` targets auth, validation, transition, and tenant isolation failures.
Junior reviewer miss: approving the UI because it looks complete without checking whether its hooks invalidate enough cached data after mutations.

## Retrospective: what review of these slices should have caught

The slices above describe the intended design. A later line-by-line pass found the following. Each item is confirmed in code; none are fixed in this repo.

| Slice | Finding | Evidence | Severity |
| --- | --- | --- | --- |
| 2 | Handler errors bypass the wrapper's error mapping because the handler is returned unawaited | `src/lib/middleware/with-route-contract.ts:65` | High: every typed 400/401/404 from services and login is lost |
| 2 | Password check always uses the mock map, even in Prisma mode | `src/lib/auth/session.ts:15,79` | High for any real deployment |
| 2 | Platform-admin tenant choice is not validated against existing tenants | `session.ts:83` | Medium |
| 2 | Session token returned in the login JSON as well as the `httpOnly` cookie | `src/app/api/auth/login/route.ts:21` | Low to medium |
| 1 | Prisma playbook update writes before the tenant check | `src/repositories/prisma/prisma-playbook-repository.ts:88-99` | Medium (guarded by the service today) |
| 1 | No unique `(tenantId, version)` on configs or `(tenantId, accountId)` on forecasts | `prisma/schema.prisma:119-127,173-187` | Medium |
| 3 | Engine trusts weights and floor/target spacing; only Zod guards them | `src/lib/scoring/health-score-engine.ts:39-53,90-92` | Medium if rows bypass the API |
| 4 | Transitions are check-then-write, so concurrent requests both succeed | `src/services/playbook-service.ts:60-77` | Medium |
| 4 | `ownerUserId` on playbook creation is not checked against the tenant | `src/lib/validation/account-schemas.ts:24` | Medium |
| 4 | Seed forecast attributes an `IN_PROGRESS` playbook, violating the service rule | `src/repositories/mock/mock-data.ts:133,152` | Low (data quality) |
| 5 | Tests drive only one path through the real wrapper | `src/tests/platform-behavior.test.ts` | Explains why the first item survived |

Checks that came back clean: no header-trusted identity or default mock user (identity is cookie-plus-server-session only, `session.ts:41-54`); no stray `*/` inside block comments; every tenant-owned read in both adapters filters by `tenantId`; body `ZodError`s do map to `400` (`with-route-contract.ts:80-91`); and the snapshot replace is transactional in Prisma (`prisma-account-repository.ts:136-151`).

### Decision revisited: synchronous recalculation on config publish

The senior note at `src/services/health-score-config-service.ts:46` argues for coupling publish and recalculation. The trade-off, made explicit:

1. Keep it synchronous (current). Pros: the response carries the new snapshots, and the UI never shows "new config, old scores". Cons: request latency grows with tenant size, and a recalculation failure after the config write leaves a new active config with old snapshots, because there is no transaction across the two.
2. Enqueue recalculation and mark snapshots stale. Pros: fast publish, retries. Cons: requires a queue and a "stale" indicator in the UI.
3. Version-pin snapshots (store `configVersion` on each snapshot). Pros: the UI can show which formula produced a score. Cons: a schema change; `AccountHealthSnapshot` has no version column today (`schema.prisma:142-154`).

For a teaching codebase option 1 is right; option 3 is the cheapest step toward production honesty.

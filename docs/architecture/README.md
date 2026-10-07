# Architecture Overview

SignalDesk is a Next.js App Router application that keeps request handling, business logic, and persistence boundaries explicit. The UI lives in `src/app/page.tsx` and the components under `src/components`, but user actions leave the browser through client hooks such as `src/hooks/use-account-detail.ts` and land in REST route files like `src/app/api/accounts/[accountId]/playbook-runs/route.ts`. Those route files stay thin because `src/lib/middleware/with-route-contract.ts` owns auth, permission checks, and Zod parsing before the request reaches services.

The service layer in `src/services` owns product behavior. `src/services/health-score-config-service.ts` updates versioned configs and immediately triggers recalculation through `src/services/health-score-service.ts`; `src/services/playbook-service.ts` owns workflow transitions; `src/services/renewal-forecast-service.ts` owns attribution rules. Services call repository contracts from `src/repositories/contracts.ts`, and the active adapter is chosen once in `src/repositories/repository-factory.ts`.

Persistence is split into two realistic paths. `src/repositories/prisma/*` shows the production-style PostgreSQL/Prisma boundary backed by `prisma/schema.prisma`, while `src/repositories/mock/mock-repository-factory.ts` keeps the project runnable in learning mode with deterministic data from `src/repositories/mock/mock-data.ts`. This is a deliberate architecture choice: the app teaches real repository and tenant-scoping patterns even when the default runtime uses mock data.

Cross-cutting concerns stay centralized. Auth and session resolution live in `src/lib/auth/session.ts`, RBAC lives in `src/lib/auth/permissions.ts`, request validation lives in `src/lib/validation/*`, and scoring math lives in `src/lib/scoring/health-score-engine.ts`. The docs in `docs/architecture` and `docs/learning` trace those exact files so you can read the codebase as a set of connected layers instead of isolated files.

## Layer map

| Layer | Files | Owns | Must not own |
| --- | --- | --- | --- |
| Page and components | `src/app/page.tsx`, `src/components/*.tsx` | Rendering, local form drafts, selected-account state | Permission decisions that matter, score math, transition rules |
| Hooks | `src/hooks/*.ts` | Query keys, mutations, cache invalidation | Business validation |
| HTTP client | `src/lib/http/api-client.ts` | `fetch`, JSON parsing, turning `{ error: { message } }` into a thrown `Error` | Retries, auth |
| Route files | `src/app/api/**/route.ts` | Declaring `permission`, `requireTenant`, `bodySchema`; building `TenantScopedContext` from the session | Queries, rules |
| Route contract | `src/lib/middleware/with-route-contract.ts` | Session lookup, RBAC, tenant presence, body parsing, error envelope | Domain rules |
| Auth | `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts` | Cookie to session, role to permissions | Data access beyond users and sessions |
| Validation | `src/lib/validation/*.ts` | Shape plus cross-field invariants (weights sum to 100, completed needs outcome) | Cross-entity rules |
| Services | `src/services/*.ts` | Recalculation, config versioning, transitions, attribution, audit | SQL/ORM details |
| Scoring engine | `src/lib/scoring/health-score-engine.ts` | Pure math | I/O |
| Repositories | `src/repositories/contracts.ts`, `mock/*`, `prisma/*` | Tenant-scoped persistence | Business rules |

## The route contract in one picture

Every wrapped handler runs the same sequence, in this order (`src/lib/middleware/with-route-contract.ts:44-65`):

1. `getCurrentSessionFromRequest(request)` (line 45). This always runs, even on routes without a permission, such as login.
2. If the route declares a `permission`: no session gives `401 UNAUTHORIZED` (lines 48-50); a role without the permission gives `403 FORBIDDEN` (lines 52-54).
3. If `requireTenant` is set and the session has no `tenantId`: `400 BAD_REQUEST` (lines 57-59).
4. If a `bodySchema` exists: `bodySchema.parse(await request.json())` (lines 61-63). A `ZodError` maps to `400 VALIDATION_ERROR` with `error.flatten()` details (lines 80-91). Malformed JSON throws a `SyntaxError`, which falls through to the generic `500 INTERNAL_SERVER_ERROR` (lines 93-101).
5. `return handler(...)` (line 65), with no `await`.

Step 5 matters. Because the handler's promise is returned rather than awaited inside the `try`, a rejection from the handler never reaches the `catch` on line 66. Steps 1 to 4 get the tidy JSON envelope. Anything a service throws (`notFound`, `badRequest`), the account-list query `parse()` inside the handler (`src/app/api/accounts/route.ts:22`), and the `unauthorized()` thrown by `createSessionForCredentials()` during login all escape the wrapper and are handled by Next.js as an unhandled route error instead. The behaviour was reproduced with a minimal copy of the control flow under `node --test` (see `docs/learning/testing-rationale.md`); the fix is `return await handler(...)`.

## Adapter selection

`getRepositoryBundle()` (`src/repositories/repository-factory.ts:18-30`) caches one bundle per module instance. Services call it on every invocation instead of receiving a bundle as a parameter, so tests swap adapters with `resetRepositoryBundleForTests()` (line 32) together with `resetMockRepositoryState()` (`src/repositories/mock/mock-repository-factory.ts:253`). The mock store is module-level state (`mock-repository-factory.ts:50-58`), so data written in a dev session lasts until the server process restarts.

## Mock vs Prisma parity

| Operation | Mock (`mock-repository-factory.ts`) | Prisma (`src/repositories/prisma/*`) | Parity note |
| --- | --- | --- | --- |
| Account list | `assertTenantScope` + in-memory filter, lines 102-122 | `findMany` where `tenantId`, child includes also filtered, `prisma-account-repository.ts:17-73` | Prisma orders by name; mock keeps insertion order |
| Snapshot replace | filter out tenant, push new, lines 132-135 | `$transaction([deleteMany, createMany])`, lines 135-151 | Equivalent |
| Config upsert | deactivate all tenant rows, push next version, lines 145-164 | reads `previous` outside the transaction, then deactivates and creates inside it, `prisma-health-config-repository.ts:47-80` | Prisma version number can be duplicated under concurrent publishes; the schema has no unique `(tenantId, version)` |
| Playbook status update | tenant-scoped find, throw before mutating, lines 191-201 | `update` by `id` only, tenant check after the write, `prisma-playbook-repository.ts:87-99` | Prisma writes first, then throws |
| Forecast upsert | tenant-scoped find, mutate or push, lines 207-238 | `findFirst` then `update` or `create`, `prisma-renewal-forecast-repository.ts:38-66` | No unique `(tenantId, accountId)` in the schema, so a race can create two forecasts for one account |
| Audit create | ignores `context`, stores `log`, lines 241-244 | ignores `context`, writes `log.tenantId`, `prisma-audit-log-repository.ts:19-31` | Both trust the service to set `tenantId` from context (`audit-log-service.ts:29`) |

## Where to go next

- `request-lifecycle.md` for step-by-step traces with the status code each failure produces.
- `auth-and-permissions.md` for the permission matrix and session rules.
- `domain-model.md` for entities and which invariants live in code rather than the schema.

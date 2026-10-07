# SignalDesk

SignalDesk is a learning-oriented customer success and health scoring platform built with Next.js, TypeScript, React Query, Zod, and Prisma-style repository boundaries. It aggregates account signals, computes a configurable weighted health score, drives playbook execution, tracks renewal forecasts, and keeps auth, RBAC, tenant scoping, and business rules explicit in the codebase.

## Runtime modes

- `DATA_SOURCE=mock` is the default learning mode and uses deterministic in-memory repositories from `src/repositories/mock/mock-repository-factory.ts`.
- `DATA_SOURCE=prisma` switches the app to the production-style repository path in `src/repositories/prisma/*` backed by `prisma/schema.prisma`.

The switch is read exactly once, in `getRepositoryBundle()` at `src/repositories/repository-factory.ts:18-30`; any value other than the literal string `prisma` (including an unset variable) selects the mock adapter.

There is no `.env.example` in this export (`.gitignore` excludes `.env*` and nothing re-adds an example file), so create `.env` by hand if you need one. The only environment variables the code reads are:

| Variable | Read at | Effect |
| --- | --- | --- |
| `DATA_SOURCE` | `src/repositories/repository-factory.ts:25` | `prisma` selects the Prisma adapter; anything else selects mock |
| `DATABASE_URL` | `prisma/schema.prisma:7` | PostgreSQL connection string for the Prisma path only |
| `NODE_ENV` | `src/lib/db/prisma.ts:21,24`, `src/app/api/auth/login/route.ts:28` | Prisma log level, global client caching, and the `secure` cookie flag |

Two practical consequences:

- Mock mode still needs a generated Prisma client. `repository-factory.ts:14` imports the Prisma bundle statically, which imports `src/lib/db/prisma.ts`, which constructs a `PrismaClient` at module load (`prisma.ts:18-22`). Run `npm run prisma:generate` before `npm run dev` or `npm run test` even if you never touch a database.
- Prisma mode has no migrations folder and no seed script in this repo. You would need to create the schema yourself (for example `npx prisma db push`) and insert tenants, users, accounts, and an active `HealthScoreConfig` per tenant. Login will still only succeed for the five demo emails, because the password check always goes through the mock `demoPasswords` map (`src/lib/auth/session.ts:15,79`), even in Prisma mode.

## Commands

```bash
npm install
npm run prisma:generate
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
```

None of these commands have been run as part of the documentation pass (no `node_modules` exists in this checkout). `npm run test` runs Vitest over `src/tests/**/*.test.ts` (`vitest.config.ts`), which is currently a single file with four tests.

## Demo personas

All demo users share the password `demo-password` (`src/repositories/mock/mock-data.ts:39-45`). The bootstrap endpoint returns that password and the persona list to the browser so the login panel can prefill it (`src/app/api/bootstrap/route.ts:24-32`); that is acceptable for a demo and must not survive into a real deployment.

| Email | Role | Home tenant (`mock-data.ts:31-37`) |
| --- | --- | --- |
| `alex@platform.dev` | `PLATFORM_ADMIN` | none; chooses a tenant at login |
| `morgan@acme.dev` | `ORG_ADMIN` | `tenant-acme` |
| `taylor@acme.dev` | `CSM` | `tenant-acme` |
| `jordan@acme.dev` | `LEADERSHIP` | `tenant-acme` |
| `riley@orbit.dev` | `ORG_ADMIN` | `tenant-orbit` (not shown in the bootstrap persona list) |

Seed accounts: `acct-northwind` and `acct-horizon` in Acme, `acct-orbit-hidden` in Orbit (the cross-tenant canary used by the isolation test). With the Acme v1 config, Northwind scores 33 (`AT_RISK`) and Horizon scores 85 (`HEALTHY`); those numbers were reproduced by running a copy of the scoring engine under `node --test` (see `docs/learning/testing-rationale.md`).

## Repository map

| Path | Role |
| --- | --- |
| `src/app/page.tsx`, `src/components/*` | Client UI; `DashboardApp` is the composition root |
| `src/hooks/*` | React Query hooks; every network call goes through `src/lib/http/api-client.ts` |
| `src/app/api/**/route.ts` | 13 route handlers across 11 files; 10 use `withRouteContract()`, while `auth/logout`, `auth/session` and `bootstrap` are plain handlers |
| `src/lib/middleware/with-route-contract.ts` | Auth, RBAC, tenant check, body parsing, error-to-JSON mapping |
| `src/lib/auth/*` | Cookie sessions (`session.ts`) and the role-permission map (`permissions.ts`) |
| `src/lib/validation/*` | Zod schemas for every request body and the account list query |
| `src/lib/scoring/health-score-engine.ts` | Pure weighted-score math |
| `src/services/*` | Product rules: recalculation, config versioning, playbook transitions, forecast attribution, audit |
| `src/repositories/contracts.ts` | Repository interfaces plus `TenantScopedContext` |
| `src/repositories/mock/*`, `src/repositories/prisma/*` | The two adapters |
| `src/jobs/recalculate-tenant-health-scores.ts` | Thin job wrapper around recalculation |
| `src/tests/platform-behavior.test.ts` | The only test file |
| `prisma/schema.prisma` | PostgreSQL schema for the Prisma adapter |

## Known issues found during the documentation pass

These were confirmed by reading the code; details and line references are in the linked docs.

1. `withRouteContract()` returns `handler(...)` without `await` (`src/lib/middleware/with-route-contract.ts:65`), so errors thrown inside a handler, including every `notFound()`/`badRequest()` raised by services and the `unauthorized()` raised by login, skip the wrapper's `catch` and do not become the documented JSON error envelope. See `docs/architecture/request-lifecycle.md`.
2. Playbook status transitions are check-then-write with no conditional update, so two concurrent PATCHes on the same run can both pass the guard (`src/services/playbook-service.ts:60-77`).
3. The Prisma playbook adapter updates by `id` alone and checks the tenant only after the write (`src/repositories/prisma/prisma-playbook-repository.ts:88-99`).
4. Login's password check always uses the mock `demoPasswords` map, even in Prisma mode (`src/lib/auth/session.ts:15,79`); the `User.password` column in `prisma/schema.prisma:77` is never read.
5. The seed forecast `renewal-northwind` attributes an `IN_PROGRESS` playbook (`mock-data.ts:133,152`), which the service's completed-only rule would reject on any re-save.

## Where to start reading

- Architecture summary: `docs/architecture/README.md`
- Auth, RBAC and tenancy: `docs/architecture/auth-and-permissions.md`
- Entities and invariants: `docs/architecture/domain-model.md`
- Request traces: `docs/architecture/request-lifecycle.md`
- Guided reading path: `docs/learning/guided-reading-path.md`
- Flow traces: `docs/learning/flow-traces.md`
- Load-bearing files: `docs/learning/load-bearing-files.md`
- Concepts: `docs/learning/concepts-demonstrated.md`
- Tests, exercises, and debugging drills: `docs/learning/testing-rationale.md`
- Design history and PR slices: `docs/learning/build-journal.md`

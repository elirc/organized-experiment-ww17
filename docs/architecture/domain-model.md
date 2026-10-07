# Domain Model

```mermaid
erDiagram
    Tenant ||--o{ User : has
    Tenant ||--o{ Session : issues
    Tenant ||--o{ Account : owns
    Tenant ||--o{ HealthScoreConfig : versions
    Tenant ||--o{ AccountHealthSnapshot : stores
    Tenant ||--o{ PlaybookRun : tracks
    Tenant ||--o{ RenewalForecast : forecasts
    Tenant ||--o{ AuditLog : records

    User ||--o{ Session : authenticates
    User ||--o{ Account : owns
    User ||--o{ PlaybookRun : assigned
    User ||--o{ RenewalForecast : updates
    User ||--o{ AuditLog : acts

    Account ||--o{ AccountHealthSnapshot : snapshots
    Account ||--o{ PlaybookRun : runs
    Account ||--o{ RenewalForecast : forecasted

    HealthScoreConfig ||--o{ HealthScoreComponent : contains
```

## Tenant
Schema/model: `prisma/schema.prisma` (`model Tenant`)
Primary service owner: tenant context is carried through every tenant-scoped service via `TenantScopedContext` in `src/repositories/contracts.ts`, then enforced in concrete services like `src/services/account-service.ts` and `src/services/renewal-forecast-service.ts`.

## User
Schema/model: `prisma/schema.prisma` (`model User`)
Primary service owner: `src/lib/auth/session.ts` resolves users into authenticated sessions, and `src/lib/auth/permissions.ts` turns `role` into allowed actions.

## Session
Schema/model: `prisma/schema.prisma` (`model Session`)
Primary service owner: `src/lib/auth/session.ts` creates, hydrates, and destroys sessions; route files depend on that through `src/lib/middleware/with-route-contract.ts`.

## Account
Schema/model: `prisma/schema.prisma` (`model Account`)
Primary service owner: `src/services/account-service.ts` owns list and detail reads, including how account data is combined with health snapshots, playbooks, and renewal forecasts.

## HealthScoreConfig
Schema/model: `prisma/schema.prisma` (`model HealthScoreConfig`)
Primary service owner: `src/services/health-score-config-service.ts` owns retrieval, versioning, and recalculation side effects after updates.

## HealthScoreComponent
Schema/model: `prisma/schema.prisma` (`model HealthScoreComponent`)
Primary service owner: `src/lib/scoring/health-score-engine.ts` consumes these rows as the typed scoring formula, and `src/lib/validation/health-score-schemas.ts` enforces component-level invariants before they are saved.

## AccountHealthSnapshot
Schema/model: `prisma/schema.prisma` (`model AccountHealthSnapshot`)
Primary service owner: `src/services/health-score-service.ts` computes and replaces snapshots using `calculateHealthSnapshot()` from `src/lib/scoring/health-score-engine.ts`.

## PlaybookRun
Schema/model: `prisma/schema.prisma` (`model PlaybookRun`)
Primary service owner: `src/services/playbook-service.ts` owns creation plus allowed status transitions.

## RenewalForecast
Schema/model: `prisma/schema.prisma` (`model RenewalForecast`)
Primary service owner: `src/services/renewal-forecast-service.ts` owns list reads and validates attribution to completed playbooks from the same account.

## AuditLog
Schema/model: `prisma/schema.prisma` (`model AuditLog`)
Primary service owner: `src/services/audit-log-service.ts` writes audit rows for health config changes, score recalculation, playbook lifecycle events, and forecast updates.

## Two type systems

The Prisma schema (`prisma/schema.prisma`) and the hand-written domain types (`src/lib/domain/models.ts`) describe the same entities. Services and contracts only see the domain types; every Prisma adapter maps rows field by field (for example `prisma-account-repository.ts:80-96`) and converts `DateTime` to ISO strings. The mapping is where drift hides: add a column to the schema and nothing fails until someone forgets to map it.

| Concept | Schema | Domain type | Difference |
| --- | --- | --- | --- |
| Enums | `enum UserRole` etc., `schema.prisma:10-54` | `as const` arrays, `models.ts:12-64` | Must be kept identical by hand; the Zod schemas use the domain arrays |
| Dates | `DateTime` | ISO `string` | Converted in each adapter |
| Snapshot breakdown | `breakdownJson Json`, `schema.prisma:151` | `breakdown: HealthBreakdownItem[]`, `models.ts:127-144` | Cast with `as never` on the way out (`prisma-account-repository.ts:66,132`), so no runtime check |
| User password | `password String`, `schema.prisma:77` | absent from `User` (`models.ts:71`) | Never read; see `auth-and-permissions.md` |

## Invariants: where each one actually lives

| Invariant | Enforced in | Not enforced in |
| --- | --- | --- |
| Weights sum to exactly 100 | `healthScoreConfigSchema` superRefine, `src/lib/validation/health-score-schemas.ts:40-46` | Schema, engine. `calculateHealthSnapshot()` trusts whatever weights it receives |
| 3 to 5 components, each weight 5 to 60 | `health-score-schemas.ts:23,30-31` | Schema |
| One component per signal type | `health-score-schemas.ts:48-54` | Schema (no unique on `configId, signalType`) |
| Floor and target on the correct side for the direction | `health-score-schemas.ts:56-72` | Schema, engine. A stored row with `floorValue === targetValue` divides by zero in `normalize()` (`health-score-engine.ts:42,49`) |
| Exactly one active config per tenant | Service flow (deactivate then create), `prisma-health-config-repository.ts:53-80` | Schema has no partial unique index |
| Config versions increase per tenant | `previous.version + 1`, `prisma-health-config-repository.ts:62` | Schema has no unique `(tenantId, version)`, and `previous` is read outside the transaction (lines 48-51) |
| Playbook transitions follow the allowed map | `allowedTransitions`, `src/services/playbook-service.ts:21-26,66-75` | Repository and schema. Concurrent requests can both pass (see `request-lifecycle.md`) |
| Completed playbooks have an outcome | `updatePlaybookStatusSchema`, `src/lib/validation/playbook-schemas.ts:20-28` | Schema (`outcome String?`) |
| One renewal forecast per account | `upsertByAccount` find-then-write, `prisma-renewal-forecast-repository.ts:38-66` | Schema has no unique `(tenantId, accountId)` |
| Attributed playbook belongs to the same account and is `COMPLETED` | `src/services/renewal-forecast-service.ts:42-61` | Schema: `attributedPlaybookRunId String?` has no relation (`schema.prisma:183`), and the check runs only at write time |
| Child rows share the parent's tenant | Adapters always write `tenantId: context.tenantId` | Schema: no composite foreign keys, so a row's `tenantId` and its account's `tenantId` can disagree if written outside the adapters |

## Seed data worth knowing

From `src/repositories/mock/mock-data.ts`:

- Two tenants (lines 26-29), five users (lines 31-37), three accounts (lines 47-93). `acct-orbit-hidden` exists only to prove isolation.
- Acme config v1 has five components summing to 100 (lines 103-107); Orbit v1 has four components summing to 100 (lines 117-120).
- `mockHealthSnapshots` is empty (line 125). That is why the first portfolio read triggers recalculation (`src/services/account-service.ts:24-27`).
- One playbook run, `playbook-northwind-checkin`, in `IN_PROGRESS` (lines 127-141).
- Forecast `renewal-northwind` attributes that `IN_PROGRESS` run (line 152). The seed therefore violates the completed-only attribution rule the service enforces. Re-submitting that forecast unchanged through `POST /api/renewal-forecasts` is rejected with "Only completed playbooks can be attributed to renewal outcomes." (`renewal-forecast-service.ts:58-60`). Treat it as a reminder that write-time validation does not repair historical data.

## Lifecycle of a health snapshot

1. Created only by `recalculateTenantHealthScores()` (`src/services/health-score-service.ts:17-38`), always for every account in the tenant at once.
2. Persisted by `replaceHealthSnapshots()`, which deletes all of the tenant's snapshots first (mock `mock-repository-factory.ts:132-135`, Prisma `prisma-account-repository.ts:135-151`). History is not kept, despite the `(tenantId, accountId, calculatedAt)` index (`schema.prisma:153`) suggesting time-series reads.
3. Read as "latest per account" in both `listAccountSummaries()` and `getAccountDetail()` (`account-service.ts:49-51`).
4. Snapshot ids are `snapshot-${account.id}-${Date.now()}` (`health-score-engine.ts:95`), not database-generated.

## Exercises

1. **Goal:** Add a unique constraint that makes duplicate forecasts impossible. **Check:** `schema.prisma` declares `@@unique([tenantId, accountId])` on `RenewalForecast`, and `upsertByAccount` can become a single Prisma `upsert`.
2. **Goal:** Keep snapshot history. **Check:** recalculating twice leaves two snapshots per account, and the portfolio still shows the newest.
3. **Goal:** Make `attributedPlaybookRunId` a real relation. **Check:** deleting a playbook run either cascades or is blocked, and the schema shows `@relation` on the field.

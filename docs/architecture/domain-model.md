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

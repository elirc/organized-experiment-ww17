# Auth And Permissions

Session creation starts in `src/app/api/auth/login/route.ts`, where `withRouteContract()` validates the request body with `loginSchema` from `src/lib/validation/auth-schemas.ts`. The route then calls `createSessionForCredentials()` in `src/lib/auth/session.ts`, which looks up the user through `getRepositoryBundle().users.getByEmail()` and persists the session token through `getRepositoryBundle().sessions.createSession()`. The HTTP-only cookie name is `SESSION_COOKIE_NAME` in `src/lib/auth/session.ts`.

Session verification happens in `getCurrentSessionFromRequest()` inside `src/lib/auth/session.ts`. That function reads the cookie, looks up the server-side session record, rejects expired sessions, and hydrates the user record before returning an `AuthenticatedSession`. Routes do not re-implement that logic; they rely on `withRouteContract()` in `src/lib/middleware/with-route-contract.ts`, which resolves the session before the handler runs.

Role-based access control is centralized in `src/lib/auth/permissions.ts`. The `rolePermissions` map is the single source of truth for what `PLATFORM_ADMIN`, `ORG_ADMIN`, `CSM`, and `LEADERSHIP` can do. When a route supplies `permission: "health-config:write"` or any other permission string to `withRouteContract()`, the wrapper calls `hasPermission()` before the route handler executes. Example: `src/app/api/admin/health-score-config/route.ts` requires `health-config:write` for `POST`, while `src/app/api/accounts/route.ts` requires `accounts:read` for `GET`.

Tenant isolation is first-class. The route wrapper also enforces `requireTenant: true` for tenant-owned endpoints such as `src/app/api/accounts/route.ts`, `src/app/api/accounts/[accountId]/route.ts`, `src/app/api/renewal-forecasts/route.ts`, and `src/app/api/admin/jobs/recalculate-health/route.ts`. After auth, those routes construct a `TenantScopedContext` from `session.tenantId` and `session.user.id`. That context then flows into services and repositories rather than letting routes pass raw tenant IDs around ad hoc.

Repository-level tenant scoping is explicit in both adapters. In `src/repositories/mock/mock-repository-factory.ts`, helper logic like `assertTenantScope()` filters all tenant-owned rows by `context.tenantId`. In the Prisma path, each tenant-owned query includes `tenantId: context.tenantId` directly in the `where` clause, for example `createPrismaAccountRepository()` in `src/repositories/prisma/prisma-account-repository.ts` and `createPrismaRenewalForecastRepository()` in `src/repositories/prisma/prisma-renewal-forecast-repository.ts`. This is the code path that prevents one org from reading another org’s accounts, forecasts, or playbooks.

Platform-vs-tenant concerns are separated in the session layer. `createSessionForCredentials()` in `src/lib/auth/session.ts` allows `PLATFORM_ADMIN` users to exist without a home tenant in the underlying user record, but it still requires an explicit tenant context for tenant-scoped workflows. That means platform-level identity is distinct from the tenant context used to scope data access, which is the right shape for a multi-tenant SaaS product.

## Session lifecycle, line by line

| Step | Code | Notes |
| --- | --- | --- |
| Cookie name | `SESSION_COOKIE_NAME = "signaldesk_session"`, `src/lib/auth/session.ts:19` | |
| Credential check | `session.ts:77-81` | `users.getByEmail()` and then `validateDemoPassword()`, imported from the mock adapter at line 15 |
| Tenant resolution | `session.ts:83` | `user.tenantId ?? input.tenantId ?? null`. A user's home tenant always wins; the submitted `tenantId` only matters for a user with no home tenant |
| Tenant required | `session.ts:84-90` | Together the two checks reject any login that ends without a tenant, whatever the role |
| Token | `session.ts:94` | `crypto.randomUUID()`, stored server-side |
| Expiry | `session.ts:97` (record) and `src/app/api/auth/login/route.ts:30` (cookie) | Both are 12 hours, computed separately |
| Cookie flags | `login/route.ts:23-31` | `httpOnly`, `sameSite: "lax"`, `secure` only when `NODE_ENV === "production"`, `path: "/"` |
| Verification | `getCurrentSessionFromRequest()`, `session.ts:41-54` | No cookie gives `null`; unknown token gives `null` |
| Hydration | `hydrateSession()`, `session.ts:21-39` | Unknown user gives `null`; an expired record is deleted (line 30) and gives `null` |
| Logout | `src/app/api/auth/logout/route.ts:18-36` | Deletes the server record if a cookie exists and always clears the cookie |

There is no header-based identity anywhere. `grep` for `headers.get` in `src/` finds nothing, and a request with no cookie yields `session === null`, which every permissioned route turns into `401` at `src/lib/middleware/with-route-contract.ts:47-50`. The mock adapter has no "default user" fallback either. This is the safe shape.

`getCurrentSessionFromCookieStore()` (`session.ts:56-69`) is exported but never called anywhere in `src/`.

## Permission matrix

Built from `rolePermissions` (`src/lib/auth/permissions.ts:14-44`) and the `permission:` value each route declares.

| Endpoint | Permission | PLATFORM_ADMIN | ORG_ADMIN | CSM | LEADERSHIP |
| --- | --- | --- | --- | --- | --- |
| `GET /api/accounts` | `accounts:read` | yes | yes | yes | yes |
| `GET /api/accounts/[accountId]` | `accounts:read` | yes | yes | yes | yes |
| `POST /api/accounts/[accountId]/playbook-runs` | `playbooks:write` | yes | yes | yes | no |
| `PATCH /api/playbook-runs/[playbookRunId]/status` | `playbooks:write` | yes | yes | yes | no |
| `GET /api/renewal-forecasts` | `renewals:read` | yes | yes | yes | yes |
| `POST /api/renewal-forecasts` | `renewals:write` | yes | yes | yes | no |
| `GET /api/admin/health-score-config` | `health-config:read` | yes | yes | yes | yes |
| `POST /api/admin/health-score-config` | `health-config:write` | yes | yes | no | no |
| `POST /api/admin/jobs/recalculate-health` | `jobs:run` | yes | yes | no | no |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session`, `GET /api/bootstrap` | none | public | public | public | public |

Observations, each checked against the code:

- `PLATFORM_ADMIN` and `ORG_ADMIN` have identical permission lists (`permissions.ts:15-34`). The only thing that distinguishes a platform admin is the ability to pick a tenant at login.
- `accounts:write` is granted to three roles but no route declares it. It is a dormant permission.
- `listPermissionsForRole()` (`permissions.ts:50-52`) has no caller.
- The header comment at `permissions.ts:5` says services call it for explicit checks. No service does; the only callers of `hasPermission()` are the route wrapper (`with-route-contract.ts:52`) and the client-side `canWrite` flag in `src/components/health-config-panel.tsx:137`. The client flag only disables inputs; the server check is the real gate.

## Platform-admin tenant choice

The login panel sends whatever tenant is selected (`src/components/login-panel.tsx:38,92`). For `alex@platform.dev`, whose `tenantId` is `null` (`src/repositories/mock/mock-data.ts:32`), `session.ts:83` adopts `input.tenantId` without checking that the tenant exists. In mock mode any string is accepted and becomes the session tenant. In Prisma mode `Session.tenantId` is a foreign key (`prisma/schema.prisma:88-89`), so a nonexistent tenant fails the insert with a database error, not a clean `400`. There is also no audit row for "platform admin entered tenant X", which a real product would want.

## Password check ignores the adapter

`validateDemoPassword()` is imported from the mock adapter (`session.ts:15`) and called unconditionally (`session.ts:79`). In Prisma mode the user row comes from PostgreSQL but the password comparison still uses the in-memory `demoPasswords` map (`mock-data.ts:39-45`). `User.password` (`prisma/schema.prisma:77`) is never read. Any real deployment has to replace this with a hashed-password check behind the repository boundary.

## Tenant scoping, verified per repository method

Every tenant-owned read in both adapters filters by `context.tenantId`. The exceptions are about writes:

- `prisma-playbook-repository.ts:88-99`: `update({ where: { id } })` runs first and the `row.tenantId !== context.tenantId` check runs after the write has committed. The service guards this path with a tenant-scoped `getById()` first (`src/services/playbook-service.ts:60`), so the route cannot reach it cross-tenant today; the repository on its own is not safe. The senior note at line 118 of that file names the fix: a composite unique key, or `updateMany({ where: { id, tenantId } })` and checking `count`.
- `prisma-renewal-forecast-repository.ts:44-45`: the update uses `where: { id: existing.id }`, but `existing` came from a tenant-scoped `findFirst` (lines 39-41), so it is safe.
- Neither audit adapter uses `context` (`mock-repository-factory.ts:241`, `prisma-audit-log-repository.ts:19`). The tenant comes from `recordAuditLog()` copying `context.tenantId` (`src/services/audit-log-service.ts:29`).
- `users.getById()`/`getByEmail()` are intentionally global, because identity is not tenant-owned.

Cross-tenant references are not checked:

- `createPlaybookRun()` accepts any `ownerUserId` string (`src/lib/validation/account-schemas.ts:24`, `src/services/playbook-service.ts:39`). The UI always sends the current user (`src/components/account-detail-panel.tsx:188`), but a crafted request can assign a playbook to a user in another tenant. Prisma only checks that the user exists (`schema.prisma:164-165`).
- `Account.ownerUserId` has the same shape at the schema level (`schema.prisma:100-101`).

## Debugging scenarios

**Everything returns 401 right after a successful login.**
Where to look: the `Set-Cookie` header from `login/route.ts:23-31`, then `session.ts:42`.
Likely cause: you are running a production build (`NODE_ENV=production`) over plain `http://localhost`, so the `secure` cookie is never sent back. A second possibility is a dev-server restart: mock sessions live in module memory (`mock-repository-factory.ts:56`) and vanish with the process.
Fix: use HTTPS in production mode, or log in again after a restart.

**Leadership user sees the health config editor but saving fails.**
Where to look: `health-config-panel.tsx:137`, then `with-route-contract.ts:52`.
Cause: this is working as designed. The client flag disables the inputs, and the server returns `403` if a request is forced.

**Platform admin logs in but every page errors with a missing config.**
Where to look: `session.ts:83`, then `mock-repository-factory.ts:139-142`.
Cause: the tenant string chosen at login has no active `HealthScoreConfig`. `getActiveByTenant()` throws a plain `Error`, which surfaces as a 500.
Fix: validate `input.tenantId` against `users.listTenants()` during login.

## Exercises

1. **Goal:** Make login reject unknown tenants. **Check:** a platform-admin login with `tenantId: "tenant-nope"` returns `400`, and the existing Acme login still returns `200`.
2. **Goal:** Make `accounts:write` either used or removed. **Check:** `grep -rn "accounts:write" src` returns hits in a route or none at all, and `docs` stay accurate.
3. **Goal:** Reject a cross-tenant `ownerUserId`. **Check:** POSTing a playbook for `acct-northwind` with `ownerUserId: "user-orbit-admin"` returns `400`; the service, not the schema, owns that rule.
4. **Goal:** Make `prisma-playbook-repository.updateStatus` tenant-safe on its own. **Check:** the write uses `where` with both `id` and `tenantId`, and a cross-tenant call changes zero rows.

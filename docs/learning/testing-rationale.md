# Testing Rationale

The whole automated suite is one Vitest file, [src/tests/platform-behavior.test.ts](../../src/tests/platform-behavior.test.ts), with four tests. `beforeEach` (lines 12-15) calls `resetMockRepositoryState()` and `resetRepositoryBundleForTests()`, so every test starts from the seed data in mock mode. Run it with `npm run test` after `npm install` and `npm run prisma:generate` (the generated client is needed even in mock mode; see the README). It was not run during this documentation pass because no dependencies are installed.

## The four existing tests

`forbids a leadership user from calling the health config write endpoint` lives in [src/tests/platform-behavior.test.ts:17](../../src/tests/platform-behavior.test.ts#L17). This is worth keeping because admin-write routes are where "view-only" roles quietly become mutation-capable in real systems. Note what it does and does not exercise: it builds its own `withRouteContract()` instance (lines 24-31) with the same options the real route uses, and a handler that throws if reached. It therefore proves the wrapper's RBAC ordering, not the wiring of the real file. A fuller production suite would also import `POST` from [src/app/api/admin/health-score-config/route.ts](../../src/app/api/admin/health-score-config/route.ts#L33) and cover every role plus session expiry.

`rejects a health score config whose weights do not add to 100` lives in [src/tests/platform-behavior.test.ts:84](../../src/tests/platform-behavior.test.ts#L84). This matters because the score formula is product behavior, not presentation; if invalid totals pass the boundary in [src/lib/validation/health-score-schemas.ts](../../src/lib/validation/health-score-schemas.ts#L40), every account score becomes untrustworthy. The engine does not re-check the total (see the scratch results below), so the schema is the only guard. The test only asserts `success === false`, so it would still pass if the payload failed for an unrelated reason; asserting on the issue message would make it sharper. A fuller suite would add duplicate-signal tests, threshold-direction edge cases, and route-level request validation assertions.

`rejects an invalid playbook transition from IN_PROGRESS back to TODO` lives in [src/tests/platform-behavior.test.ts:121](../../src/tests/platform-behavior.test.ts#L121). This matters because workflow state bugs usually look harmless in code review but create operational confusion when playbooks can move backward or skip completion rules. It calls the service directly, so it confirms the `AppError` shape (`statusCode: 400`, `code: "BAD_REQUEST"`) but not the HTTP response. That gap hides the unawaited-handler issue documented in `docs/architecture/request-lifecycle.md`. A fuller suite would enumerate the full transition matrix owned by [src/services/playbook-service.ts](../../src/services/playbook-service.ts#L21) and add concurrent-update cases.

`does not leak another tenant's account into the current portfolio query` lives in [src/tests/platform-behavior.test.ts:140](../../src/tests/platform-behavior.test.ts#L140). This matters because the system’s multi-tenant promise fails the moment [src/repositories/mock/mock-repository-factory.ts](../../src/repositories/mock/mock-repository-factory.ts#L60) or the Prisma repositories stop scoping by `tenantId`. As a side effect it also exercises the lazy first-read recalculation, because the seed has no snapshots. The assertion uses `expect.not.arrayContaining(["acct-orbit-hidden"])`, which would also pass on an empty list; adding a positive assertion that the two Acme accounts are present would close that hole. A fuller suite would run the same assertions against the Prisma adapter and add child-entity leak checks for playbooks, forecasts, and snapshots.

## What is not tested, ranked by risk

| Gap | Why it matters | Where |
| --- | --- | --- |
| Any route driven through its real export | Would have caught the unawaited `handler(...)` | `src/lib/middleware/with-route-contract.ts:65` |
| Scoring engine math | It is the product's core number and is pure, so it is the cheapest thing to test | `src/lib/scoring/health-score-engine.ts:67-103` |
| Renewal attribution rules | Three branches, none tested | `src/services/renewal-forecast-service.ts:42-61` |
| Config versioning and recalculation coupling | Publishing must bump the version and refresh snapshots | `src/services/health-score-config-service.ts:21-44` |
| Session expiry and logout | Expired records must be deleted and rejected | `src/lib/auth/session.ts:29-32` |
| Prisma adapters | Zero coverage; the post-write tenant check lives here | `src/repositories/prisma/prisma-playbook-repository.ts:88-99` |

## Dependency-free checks run during this documentation pass

Because the repo has no `node_modules`, the pure logic was copied (TypeScript types stripped) into a scratch `.mjs` file outside the repo and run with `node --test` on Node 22.16.0. **Result: 11 tests, 11 passed.** What they established:

1. Northwind scores 33 (`AT_RISK`) under Acme v1, with contributions `[9, 0, 6, 15, 3.38]`.
2. Horizon scores 85 (`HEALTHY`), with contributions `[27.43, 18.18, 18, 6.6, 14.63]`.
3. Status thresholds are inclusive: 75 is `HEALTHY`, 74 `WATCHLIST`, 50 `WATCHLIST`, 49 `AT_RISK` (`health-score-engine.ts:55-65`).
4. The engine does not normalize weights. Two components at weight 60 (120 total) produce an overall score of 120. Only the Zod schema prevents this.
5. With `floorValue === targetValue`, `normalize()` divides by zero. An exact hit returns `NaN` (0/0), while values above or below clamp to 100 or 0 from plus or minus infinity. The schema forbids such rows on the API path; rows written directly to the database are not checked.
6. `calculateHealthSnapshot()` sorts `config.components` in place (`health-score-engine.ts:71-72`), mutating the caller's array. In mock mode that is the store's own config object.
7. The transition map allows exactly 4 of 16 edges: `TODO->IN_PROGRESS`, `TODO->SKIPPED`, `IN_PROGRESS->COMPLETED`, `IN_PROGRESS->SKIPPED`.
8. A check-then-write simulation with two interleaved requests from `IN_PROGRESS` (to `COMPLETED` and to `SKIPPED`) lets both pass, producing two audit entries.
9. In the permission matrix, `PLATFORM_ADMIN` equals `ORG_ADMIN`, CSM cannot write config or run jobs, and Leadership cannot write playbooks. No route requires `accounts:write`.
10. The attribution rules: no attribution is fine, a missing run gives 404, a different account gives 400, a non-completed run gives 400. The seed pair `renewal-northwind` and `playbook-northwind-checkin` falls in the last category.
11. An `async` wrapper that does `return handler()` inside `try` lets the handler's rejection escape; `return await handler()` catches it.

These are copies, so they prove the logic as transcribed, not the TypeScript files themselves. Porting items 1 to 7 and 10 into Vitest against the real imports is exercise 1 below.

## Exercise ladder

1. **Goal:** Add `src/tests/health-score-engine.test.ts` covering the Northwind and Horizon numbers above. **Check:** `npm run test` shows the new file passing, and changing any weight in the fixture breaks it.
2. **Goal:** Add a boundary test for `deriveStatus` at 49/50/74/75 through `calculateHealthSnapshot()`. **Check:** the four statuses match item 3 above.
3. **Goal:** Write a route-level test that imports `PATCH` from `src/app/api/playbook-runs/[playbookRunId]/status/route.ts`, logs in as Taylor, and requests `TODO`. **Check:** before the fix, `await PATCH(request, { params })` rejects with the `AppError` instead of resolving to a `Response`; after changing line 65 to `return await handler(...)` it returns `400` with `error.code === "BAD_REQUEST"` and `details.allowedNextStatuses` equal to `["COMPLETED", "SKIPPED"]`.
4. **Goal:** Test all three attribution rejections. **Check:** three tests, each asserting the specific message from `renewal-forecast-service.ts:50,55,59`.
5. **Goal:** Test that publishing a config bumps the version to 2 and returns one snapshot per Acme account. **Check:** `result.config.version === 2` and `result.snapshots.length === 2`.
6. **Goal:** Test session expiry. **Check:** a session record with a past `expiresAt` makes `getCurrentSessionFromRequest()` return `null` and removes the record.
7. **Goal (senior):** Make transitions race-safe and prove it. **Check:** a test firing two transitions with `Promise.all` ends with exactly one success and one rejection, and exactly one audit row.

## Debugging drills

**A test passes alone but fails in the full run.**
Where to look: `beforeEach` at `platform-behavior.test.ts:12-15`.
Cause: a new test file without both resets inherits mutated module-level state from `mock-repository-factory.ts:50-58`, or a cached bundle from `repository-factory.ts:16`.
Fix: copy the two reset calls into every file's `beforeEach`.

**Vitest cannot resolve `@prisma/client` even though tests use mock mode.**
Where to look: the import chain `repository-factory.ts:14` to `prisma-repository-factory.ts:12` to `src/lib/db/prisma.ts:12`.
Cause: the static import loads the Prisma client regardless of `DATA_SOURCE`.
Fix: run `npm run prisma:generate`; or, as a refactor, make the Prisma import lazy.

**The leadership 403 test starts returning 401.**
Where to look: the hard-coded cookie string at `platform-behavior.test.ts:36`, and `SESSION_COOKIE_NAME` at `src/lib/auth/session.ts:19`.
Cause: the cookie name was renamed in one place only, so the wrapper sees no session and stops at `with-route-contract.ts:48-50`.
Fix: build the header from the exported constant.

**A Leadership request with an invalid config body gets 403, not 400.**
Where to look: ordering in `with-route-contract.ts:47-63`.
Cause: this is working as designed. Permission is checked before the body is parsed, so an unauthorized caller gets `403` without learning anything about the schema.
Fix: none. Keep the order of session, permission, tenant, body, handler.

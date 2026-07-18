# SignalDesk

SignalDesk is a learning-oriented customer success and health scoring platform built with Next.js, TypeScript, React Query, Zod, and Prisma-style repository boundaries. It aggregates account signals, computes a configurable weighted health score, drives playbook execution, tracks renewal forecasts, and keeps auth, RBAC, tenant scoping, and business rules explicit in the codebase.

## Runtime modes

- `DATA_SOURCE=mock` is the default learning mode and uses deterministic in-memory repositories from `src/repositories/mock/mock-repository-factory.ts`.
- `DATA_SOURCE=prisma` switches the app to the production-style repository path in `src/repositories/prisma/*` backed by `prisma/schema.prisma`.

Use `.env.example` as the starting point:

```bash
cp .env.example .env
```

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

## Where to start reading

- Architecture summary: `docs/architecture/README.md`
- Request traces: `docs/architecture/request-lifecycle.md`
- Guided reading path: `docs/learning/guided-reading-path.md`
- Load-bearing files: `docs/learning/load-bearing-files.md`

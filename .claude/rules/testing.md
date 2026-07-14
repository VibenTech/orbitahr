# Testing Rules

Applies to: `**/*.test.ts`, `**/*.spec.ts`

## TypeScript Check — Mandatory After Every Code Change

After making **any** code changes in `services/tenant-api` or `apps/tenant-web`, always run the TypeScript compiler before committing:

```bash
# tenant-api
cd services/tenant-api && bunx tsc --noEmit

# tenant-web
cd apps/tenant-web && bunx tsc --noEmit
```

- Run the check for **whichever service(s) you touched**.
- Fix every error before moving on — never leave a red tsc output.
- If a model was changed in `packages/prisma-tenant/schema.prisma` but the Prisma client hasn't been regenerated yet, cast through `(db as any)` or a local `xModel(db): any` helper (see `holidayService.ts` for the pattern) to keep the build green.
- This rule applies even for one-line fixes — tsc is fast, skipping it is not.

## Backend Testing
- Use Bun's built-in test runner: `bun test`
- Test files alongside source or in `__tests__/` directories
- Integration tests should hit a real test database — do NOT mock Prisma
- Unit test pure service functions with mocked Prisma only when DB is not involved

## What to Test
- Service functions (business logic)
- Route validation (express-validator rules)
- JWT middleware (valid/invalid/expired tokens)
- Role-based access (ADMIN vs EMPLOYEE endpoints)

## Test Database
- Use a separate `DATABASE_URL` pointing to a test DB
- Run `bunx prisma db push` against test DB before test suite
- Reset between test runs with `prisma.$executeRaw` or `prisma.$transaction`

## Frontend Testing
- Component tests with `@testing-library/react` if added
- No tests for shadcn/ui primitives — they're already tested upstream

## Browser / Live UI Testing — Do Not Do This Unless Asked
- Do NOT start dev servers, open the Browser pane, log in, or click through the app to "verify" a change unless the user explicitly asks for it in that conversation turn.
- `bunx tsc --noEmit` (and `bun test` where applicable) is the default verification step for a change — treat that as sufficient unless told otherwise.
- If a change genuinely seems worth a live UI check, ask the user first instead of just doing it.

## Running Tests
```bash
cd backend && bun test
```

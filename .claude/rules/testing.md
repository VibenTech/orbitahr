# Testing Rules

Applies to: `**/*.test.ts`, `**/*.spec.ts`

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

## Running Tests
```bash
cd backend && bun test
```

# /project:review

Review the current changes or specified files for code quality, security, and adherence to WorkSyncPro conventions.

## What to check

1. **Security**
   - No password hashes or secrets exposed in API responses
   - JWT middleware applied on protected routes
   - Input validated with `express-validator` before controller logic
   - No raw SQL — use Prisma queries

2. **Architecture**
   - Controllers are thin (delegate to services)
   - Business logic lives in `services/`
   - Prisma queries only in services

3. **Code Style**
   - TypeScript types defined in `src/types/`
   - Response format: `{ success: boolean, data?, message?, errors? }`
   - Role checks use middleware, not inline conditionals

4. **Frontend**
   - App Router conventions followed
   - shadcn/ui components used where applicable
   - No direct `fetch` in components — use hooks from `hooks/`

5. **Bun**
   - No `npm`, `npx`, `node`, or `pnpm` commands referenced

## Output
Summarize findings by category. Flag critical issues first.

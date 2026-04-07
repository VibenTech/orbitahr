# /project:fix-issue

Fix the described issue in WorkSyncPro following project conventions.

## Process

1. **Understand** — Read the affected files before changing anything
2. **Locate** — Find the exact source (controller, service, route, component)
3. **Fix minimally** — Change only what's needed; don't refactor surrounding code
4. **Verify conventions**:
   - Backend: thin controllers, fat services, Prisma in services only
   - Auth: JWT middleware on all protected routes
   - Response shape: `{ success: boolean, data?, message?, errors? }`
   - Use `bun` / `bunx` for any commands
5. **Check types** — Ensure TypeScript types in `src/types/` are updated if needed

## After fixing
Run relevant check:
- Backend: `cd backend && bun run dev` (verify no startup errors)
- DB changes: `cd backend && bunx prisma generate`
- Frontend: `cd frontend && bun run lint`

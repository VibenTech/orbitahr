## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

## i18n

Conventions for internationalization:
- **Modular Files**: Keep translations in `apps/tenant-web/lib/translations/` organized by feature (e.g., `employees.i18n.ts`).
- **Main Entry**: Import and merge new translation modules in `apps/tenant-web/lib/i18n.ts`.
- **Zod Localization**: Use the global Zod error map. Do not hardcode validation strings in schemas; they will be automatically translated via the mapping in `lib/zod-i18n.ts` using keys in `common.i18n.ts`.
- **Toasts & Errors**: Always use `t()` with a fallback for `toast.success`, `toast.error`, and `error.tsx` boundaries.

## build-validation

Rules:
- Whenever changes are made to `services/tenant-api` or `apps/tenant-web`, you MUST run `bunx tsc` (in the api directory) or `bunx tsc --noEmit` (in the web directory) to verify type safety.
- You are responsible for fixing any TypeScript compilation errors introduced by your changes.
- Do not consider a task complete until both packages pass their respective type checks.

## database-migrations

Rules:
- Whenever changes are made to `packages/prisma-tenant/schema.prisma` (or any Prisma schema in the repository), you MUST create a corresponding migration SQL file under `packages/prisma-tenant/migrations/<timestamp>_<migration_name>/migration.sql`.
- You MUST run `bunx prisma generate --schema=schema.prisma` to keep generated client types in sync whenever schema modifications are made.

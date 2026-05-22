# Antigravity Rules — WorkSyncPro

These rules apply to all agent interactions in the WorkSyncPro codebase.

## 🚨 Critical rule: Database Changes Always Require Migrations

- **Always generate a named Prisma migration when a `schema.prisma` file changes.** Run the appropriate command to generate the migration:
  ```bash
  bunx prisma migrate dev --schema=packages/.../schema.prisma --name <descriptive_migration_name>
  ```
- **Never use `prisma db push` for schema changes.** Named migrations are required to track changes, review SQL, and safely replay modifications across the master DB and every single tenant DB.
- **Commit schema changes and generated migration SQL files together in the same PR/commit.** Never commit one without the other.

## 🔍 Codebase Knowledge Graph (graphify)

This workspace has a pre-compiled semantic and AST knowledge graph located in `graphify-out/`.

For all codebase architecture, flow, structure, or relationship questions:
- **First run a graph query** using `C:\Users\HP\AppData\Roaming\uv\tools\graphifyy\Scripts\graphify.exe query "<question>"` when `graphify-out/graph.json` exists.
- **Trace relationship paths** using `C:\Users\HP\AppData\Roaming\uv\tools\graphifyy\Scripts\graphify.exe path "<SymbolA>" "<SymbolB>"` (e.g., to see how the frontend interacts with service layers or database models).
- **Explain focused concepts** using `C:\Users\HP\AppData\Roaming\uv\tools\graphifyy\Scripts\graphify.exe explain "<concept>"`.
- **Do not perform broad grep/semantic searches** across the entire repository if the context can be resolved via the knowledge graph. This returns a scoped, highly accurate subgraph.
- **After code changes/modifications**, update the graph to keep it current by running:
  `C:\Users\HP\AppData\Roaming\uv\tools\graphifyy\Scripts\graphify.exe update .` (AST-only update, instant and free).

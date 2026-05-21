# Antigravity Rules — WorkSyncPro

These rules apply to all agent interactions in the WorkSyncPro codebase.

## 🚨 Critical rule: Database Changes Always Require Migrations

- **Always generate a named Prisma migration when a `schema.prisma` file changes.** Run the appropriate command to generate the migration:
  ```bash
  bunx prisma migrate dev --schema=packages/.../schema.prisma --name <descriptive_migration_name>
  ```
- **Never use `prisma db push` for schema changes.** Named migrations are required to track changes, review SQL, and safely replay modifications across the master DB and every single tenant DB.
- **Commit schema changes and generated migration SQL files together in the same PR/commit.** Never commit one without the other.

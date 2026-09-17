## 2026-09-17 - Prisma Query Optimization via Compound Unique Index & DB Filtering

**Learning:** Replaces `findFirst` with `findUnique` using Prisma compound unique selectors (`userId_workspaceId`) to leverage direct primary key/unique index lookup rather than sequential query scans. Additionally, filtering out `null` fields in Prisma queries (`dateOfBirth: { not: null }`) avoids fetching and transferring unnecessary DB rows when mapping/transforming arrays in JS.
**Action:** Always check if Prisma models define a `@unique` or `@@unique` compound constraint and use `findUnique` over `findFirst`. Filter missing/null values at the database layer before retrieving rows into application memory.

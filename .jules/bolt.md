# Bolt's Performance Journal

Critical learnings regarding performance bottlenecks, failed optimizations, and codebase-specific patterns.

## 2026-09-23 - Consolidating Status Count Queries via Prisma groupBy
**Learning:** In tenant-api services, analytics and summary endpoints often count entity totals by status using multiple individual `count()` queries in `Promise.all`. Consolidating these into a single `groupBy({ by: ['status'] })` reduces network round-trips from N to 1 while preserving exact results.
**Action:** When querying status distribution across entities in analytics services, prefer `groupBy` over multiple status-filtered `count()` queries.

## 2026-09-15 - Workforce Planning O(D*N) Iteration & DB Waterfall Optimization

**Learning:** `WorkforceService` methods (`getHeadcount`, `getCapacity`, `getBudget`) repeatedly executed array `.filter()` per department to find employee subsets, resulting in $O(D \times N)$ time complexity for headcount calculations. Additionally, `getOverview` fetched scenarios sequentially after awaiting `loadWorkforceData`.

**Action:** Group employees by `departmentId` into a `Map<string, WorkforceEmployee[]>` upfront in a single $O(N)$ pass when performing department-level aggregations, and run independent DB queries in `Promise.all` to eliminate async waterfalls.

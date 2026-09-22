## 2026-09-22 - Single-Pass Memoization for Component Aggregations
**Learning:** React components that calculate multiple KPI statistics from data arrays (e.g., pending count, approved hours, total cost) can easily introduce 5-6 redundant array traversals per render if `.filter()` and `.reduce()` are chained unmemoized. Combining them into a single-pass `useMemo` loop eliminates redundant array iterations and unnecessary re-computations on render.
**Action:** Look for React modules computing multiple stats from arrays and refactor them into a single-pass `useMemo` accumulator.

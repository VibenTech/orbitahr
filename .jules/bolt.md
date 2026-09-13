## 2026-09-13 - Memoize Data Table Column Definitions in Large Directory Views
**Learning:** Defining column arrays with inline cell functions inside React component bodies recreates the columns array on every render pass. When passed down to `DataTable` components, this breaks reference equality checks and triggers unnecessary table recalculations (such as visible column filtering and sorting logic).
**Action:** Always wrap column array definitions in `React.useMemo` when rendering tables in major data-heavy views (e.g. `EmployeesModule`).

## 2026-09-14 - Response Array Field Filtering Allocation Overhead
**Learning:** In RBAC field-level enforcement (`filterFields`), applying single-object filter functions (`filterFieldsOne`) over response arrays recreated `Set` lookup instances for every row, incurring O(N) `Set` allocations and GC overhead on multi-row API list endpoints.
**Action:** Always pre-compute and hoist lookup `Set`s outside array iterations when filtering or mapping batch response arrays.

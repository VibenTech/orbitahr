## 2026-09-24 - RBAC Field Access Filter Allocation & De-optimization
**Learning:** In tenant-api, `filterFields` runs on every controller response. When `mode === 'all'`, mapping over arrays allocates unused arrays. In `exclude` mode, using `delete` on cloned objects de-optimizes V8 hidden classes, and constructing `Set` instances inside per-row callbacks causes massive GC overhead on list queries.
**Action:** Always short-circuit `filterFields` on `mode === 'all'` and hoist `Set` rule construction outside per-row array maps.

## 2026-09-21 - Consolidate Permission Scope Resolution into EffectivePermissionCache

**Learning:** `resolveWidestScope` in `permissionScope.ts` was performing un-cached recursive database queries for role assignments, parent inheritance trees, and position permissions on every row-scope check across 20+ endpoint paths. Meanwhile, `resolveEffectivePermissions` already computed and cached all permissions in `EffectivePermissionCache` with a 60s TTL.

**Action:** Whenever checking RBAC permission scopes or field-level policies, always leverage `resolveEffectivePermissions` instead of re-querying role/position inheritance trees from the DB directly.

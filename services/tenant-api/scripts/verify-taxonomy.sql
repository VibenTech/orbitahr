-- ─────────────────────────────────────────────────────────────────────────────
-- Dynamic RBAC Phase 1 Taxonomy Verification Queries
-- Run these assertions on any migrated tenant database.
-- ─────────────────────────────────────────────────────────────────────────────

-- Assertion (a): Every user with a deprecated coarse permission has been successfully
-- backfilled with the corresponding granular permissions in user_permissions.
SELECT 
  up_old."userId",
  p_old.key AS deprecated_key,
  p_new.key AS granular_key,
  CASE 
    WHEN EXISTS (
      SELECT 1 
      FROM "user_permissions" up_new 
      WHERE up_new."userId" = up_old."userId" AND up_new."permissionId" = p_new.id
    ) THEN 'PASS'
    ELSE 'FAIL'
  END AS backfill_status
FROM "user_permissions" up_old
JOIN "permissions" p_old ON up_old."permissionId" = p_old.id
JOIN "permissions" p_new ON (
     (p_old.key = 'employees:manage' AND p_new.key LIKE 'employees:%') OR
     (p_old.key = 'payroll:manage' AND p_new.key LIKE 'payroll:%') OR
     (p_old.key = 'jobs:manage' AND p_new.key LIKE 'jobs:%') OR
     (p_old.key = 'settings:manage' AND p_new.key LIKE 'settings:%') OR
     (p_old.key = 'projects:manage' AND p_new.key LIKE 'projects:%') OR
     (p_old.key = 'assets:manage' AND p_new.key LIKE 'assets:%') OR
     (p_old.key = 'roles:manage' AND p_new.key LIKE 'roles:%')
)
WHERE p_old."isDeprecated" = true;

-- Assertion (b): Verify no users have a NULL roleId.
-- (All active users must map to a valid Role record)
SELECT 
  COUNT(*) as unmigrated_user_count,
  CASE 
    WHEN COUNT(*) = 0 THEN 'PASS'
    ELSE 'FAIL'
  END AS assertion_status
FROM "users" 
WHERE "roleId" IS NULL;

-- Assertion (c): Verify default permission groups have correct permissions mapped
SELECT 
  pg.name AS group_name,
  COUNT(pgp."permissionId") AS mapped_permission_count
FROM "permission_groups" pg
LEFT JOIN "permission_group_permissions" pgp ON pg.id = pgp."groupId"
GROUP BY pg.name
ORDER BY pg.name;

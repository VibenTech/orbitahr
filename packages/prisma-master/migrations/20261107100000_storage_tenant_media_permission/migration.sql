UPDATE "PlatformRole"
SET "permissionKeys" = ARRAY(
  SELECT DISTINCT permission
  FROM unnest("permissionKeys" || ARRAY['storage.view_tenant_media']) AS permission
  ORDER BY permission
)
WHERE "id" IN ('platform-owner', 'platform-administrator');

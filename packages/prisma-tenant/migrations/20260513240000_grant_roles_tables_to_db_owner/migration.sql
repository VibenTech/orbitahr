-- CI/CD migrations run as the shared superuser (orbitahr_tenant), so tables they create
-- are owned by that superuser. The per-tenant app user (who owns the database) needs
-- explicit grants to access those tables.
--
-- This DO block dynamically resolves the database owner and grants the necessary
-- privileges. For tenants where the migration user IS the DB owner (e.g. provisioning
-- or local dev), the condition is false and this becomes a no-op.

DO $$
DECLARE
    v_owner TEXT;
BEGIN
    SELECT pg_catalog.pg_get_userbyid(d.datdba) INTO v_owner
    FROM pg_catalog.pg_database d
    WHERE d.datname = current_database();

    IF v_owner IS NOT NULL AND v_owner <> current_user THEN
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON "roles"               TO %I', v_owner);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON "permissions"         TO %I', v_owner);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON "role_permissions"    TO %I', v_owner);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON "position_permissions" TO %I', v_owner);
    END IF;
END $$;

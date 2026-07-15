#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# Ephemeral migration check — for CI and local disposable Postgres.
#
# Creates fresh databases, runs prisma migrate deploy on master + two
# tenant DBs (simulates multi-tenant), then re-runs tenant deploy on
# the first DB to ensure the chain is idempotent.
#
# Env (defaults suit GitHub Actions + postgres service on localhost:5432):
#   PGHOST      default 127.0.0.1
#   PGPORT      default 5432
#   PGUSER      default postgres
#   PGPASSWORD  default postgres
#
# Usage (from repo root):
#   bash infra/scripts/migrate-ci-verify.sh
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "${ROOT}"

export PGHOST="${PGHOST:-127.0.0.1}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-postgres}"
export PGPASSWORD="${PGPASSWORD:-postgres}"

MASTER_DB="${CI_MASTER_DB:-orbitahr_ci_master}"
TENANT_A="${CI_TENANT_DB_A:-tenant_ci_a}"
TENANT_B="${CI_TENANT_DB_B:-tenant_ci_b}"

wait_for_pg() {
  for _ in $(seq 1 60); do
    if pg_isready -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "ERROR: Postgres not reachable at ${PGHOST}:${PGPORT}" >&2
  return 1
}

command -v pg_isready >/dev/null 2>&1 || {
  echo "ERROR: pg_isready not found. Install postgresql-client." >&2
  exit 1
}

echo ">>> Waiting for Postgres…"
wait_for_pg

echo ">>> Recreating CI databases (drop if exist)…"
for db in "$MASTER_DB" "$TENANT_A" "$TENANT_B"; do
  dropdb -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" --if-exists "$db" >/dev/null 2>&1 || true
  createdb -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" "$db"
done

MASTER_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${MASTER_DB}"
TENANT_A_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${TENANT_A}"
TENANT_B_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${TENANT_B}"

echo ">>> Master: prisma migrate deploy…"
DATABASE_URL="$MASTER_URL" bunx prisma migrate deploy --schema="${ROOT}/packages/prisma-master/schema.prisma"

echo ">>> Tenant DB ${TENANT_A}: prisma migrate deploy…"
DATABASE_URL="$TENANT_A_URL" bunx prisma migrate deploy --schema="${ROOT}/packages/prisma-tenant/schema.prisma"

echo ">>> Tenant DB ${TENANT_B}: prisma migrate deploy…"
DATABASE_URL="$TENANT_B_URL" bunx prisma migrate deploy --schema="${ROOT}/packages/prisma-tenant/schema.prisma"

echo ">>> Re-run tenant ${TENANT_A} (must be no-op / idempotent)…"
DATABASE_URL="$TENANT_A_URL" bunx prisma migrate deploy --schema="${ROOT}/packages/prisma-tenant/schema.prisma"

# ─────────────────────────────────────────────────────────────────
# Partial unique indexes are hand-written raw SQL in the init migration —
# Prisma's schema.prisma cannot express them, so `migrate diff` never reports
# them missing. A future squash regenerated from schema.prisma would SILENTLY
# drop all of them, and losing e.g. workspace_default_uq corrupts data quietly
# (two default workspaces) rather than failing loudly. This assertion is the
# safety net: it fails CI the moment any of the nine goes missing.
# ─────────────────────────────────────────────────────────────────
echo ">>> Asserting the 9 hand-maintained partial unique indexes exist on ${TENANT_A}…"
EXPECTED_INDEXES=(
  role_org_name_uq
  role_assignment_org_uq
  permission_cache_org_uq
  leave_policy_active_uq
  employee_compensation_open_uq
  employee_assignment_open_uq
  workspace_default_uq
  currency_base_uq
  membership_default_uq
)
missing_indexes=0
for idx in "${EXPECTED_INDEXES[@]}"; do
  found="$(psql "$TENANT_A_URL" -tAc "SELECT 1 FROM pg_indexes WHERE indexname = '${idx}';" || true)"
  if [ "$found" != "1" ]; then
    echo "  MISSING partial unique index: ${idx}" >&2
    missing_indexes=1
  fi
done
if [ "$missing_indexes" -ne 0 ]; then
  echo "ERROR: one or more partial unique indexes are missing from the migrated schema." >&2
  echo "       They live as raw SQL in packages/prisma-tenant/migrations/*_init/migration.sql" >&2
  echo "       and must be preserved in any squash/regeneration." >&2
  exit 1
fi
echo ">>> OK — all 9 partial unique indexes present."

echo ">>> OK — all migration deploy steps succeeded on ephemeral databases."

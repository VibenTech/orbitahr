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

MASTER_DB="${CI_MASTER_DB:-worksyncpro_ci_master}"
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

echo ">>> OK — all migration deploy steps succeeded on ephemeral databases."

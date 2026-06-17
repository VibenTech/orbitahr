#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# OrbitaHR — Migration Baseline Script
#
# USE CASE: You had databases set up with `prisma db push` (no
# migration history). You're switching to `prisma migrate deploy`.
# Running migrate.sh directly would fail because the tables already
# exist and Prisma would try to CREATE them again.
#
# This script marks the initial migration as "already applied"
# WITHOUT running the SQL, so future migrations apply cleanly.
#
# Run this ONCE on your existing VPS before the first deploy that
# uses prisma migrate deploy.
#
# After running this, use migrate.sh / deploy.sh normally.
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="${HOME}/orbitahr"
INIT_MIGRATION="20250101000000_init"
LOG_FILE="/var/log/orbitahr-migrate.log"

log()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"; }
die()  { log "ERROR: $*"; exit 1; }

log "════════════════════════════════════════"
log "OrbitaHR — Migration Baseline"
log "Migration: ${INIT_MIGRATION}"
log "════════════════════════════════════════"

cd "${DEPLOY_DIR}"

[[ -f .env ]] || die ".env not found"

set -a
# shellcheck disable=SC1091
source .env 2>/dev/null || true
set +a

MASTER_DB_USER="${MASTER_DB_USER:-orbitahr}"
TENANT_DB_USER="${TENANT_DB_USER:-orbitahr_tenant}"

docker inspect orbitahr-master-db --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "orbitahr-master-db not running."

# ── Baseline master DB ────────────────────────────────────────────
log "Baselining master DB..."
docker compose --env-file .env run --rm --no-deps provisioning-engine \
  sh -c "bunx prisma migrate resolve \
    --applied '${INIT_MIGRATION}' \
    --schema=/workspace/packages/prisma-master/schema.prisma" \
  && log "Master DB: baselined." \
  || log "WARN: Master DB baseline may have already been applied — continuing."

# ── Baseline each tenant DB ───────────────────────────────────────
log "Querying active tenants..."
TENANT_DBS=$(docker exec orbitahr-master-db psql \
  -U "${MASTER_DB_USER}" \
  -d orbitahr_master \
  -t -A \
  -c 'SELECT "dbName" FROM "Tenant" WHERE "isActive" = true ORDER BY "createdAt";' \
  2>/dev/null) || die "Could not query master DB."

if [[ -z "${TENANT_DBS}" ]]; then
  log "No active tenants found."
else
  while IFS= read -r DB_NAME; do
    [[ -z "${DB_NAME}" ]] && continue
    log "  Baselining tenant: ${DB_NAME}..."
    DATABASE_URL="postgresql://${TENANT_DB_USER}:${TENANT_DB_PASSWORD}@tenant-db:5432/${DB_NAME}"

    docker compose --env-file .env run --rm --no-deps \
      -e DATABASE_URL="${DATABASE_URL}" \
      tenant-api \
      sh -c "bunx prisma migrate resolve \
        --applied '${INIT_MIGRATION}' \
        --schema=/workspace/packages/prisma-tenant/schema.prisma" \
      && log "  [${DB_NAME}] Baselined." \
      || log "  WARN: [${DB_NAME}] Baseline may already exist — skipping."
  done <<< "${TENANT_DBS}"
fi

log "════════════════════════════════════════"
log "Baseline complete. You can now run migrate.sh safely."

#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# WorkSyncPro — Database Migration Runner
#
# Usage: ./infra/scripts/migrate.sh
#
# What it does:
#   1. Runs `prisma migrate deploy` on the master DB
#   2. Queries all active tenants from master DB
#   3. Runs `prisma migrate deploy` on every tenant DB
#
# Safe to re-run — prisma migrate deploy is idempotent.
# Only applies pending migrations; skips already-applied ones.
#
# Prerequisites:
#   - Infra running: docker compose -f docker-compose.infra.yml up -d
#   - App images pulled: docker compose pull (or after a deploy)
#   - /opt/worksyncpro/.env with secrets
#
# First time on an existing DB (set up with db push)?
#   Run baseline.sh first to mark the init migration as applied.
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="${HOME}/worksyncpro"
LOG_FILE="${DEPLOY_DIR}/logs/migrate.log"
mkdir -p "${DEPLOY_DIR}/logs"

log()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"; }
die()  { log "ERROR: $*"; exit 1; }
warn() { log "WARN:  $*"; }

log "════════════════════════════════════════"
log "WorkSyncPro — Migration Runner"
log "════════════════════════════════════════"

cd "${DEPLOY_DIR}"

# ── Validate prerequisites ────────────────────────────────────────
[[ -f .env ]] || die ".env not found at ${DEPLOY_DIR}/.env"

docker inspect wsp-master-db --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "wsp-master-db is not running. Start infra: docker compose -f docker-compose.infra.yml up -d"

# Load env vars we need directly
MASTER_DB_USER="${MASTER_DB_USER:-}"
TENANT_DB_USER="${TENANT_DB_USER:-}"
TENANT_DB_PASSWORD="${TENANT_DB_PASSWORD:-}"

# Source .env to get vars not already in environment
set -a
# shellcheck disable=SC1091
source .env 2>/dev/null || true
set +a

MASTER_DB_USER="${MASTER_DB_USER:-wsp}"
TENANT_DB_USER="${TENANT_DB_USER:-wsp_tenant}"

# ── Step 1: Master DB migration ───────────────────────────────────
# Mount migration files from the VPS git checkout so the container always
# sees the latest migrations even before a new image has been built/deployed.
log "Running master DB migrations..."
docker compose --env-file .env run --rm --no-deps \
  -v "${DEPLOY_DIR}/packages/prisma-master/migrations:/workspace/packages/prisma-master/migrations:ro" \
  -v "${DEPLOY_DIR}/packages/prisma-master/schema.prisma:/workspace/packages/prisma-master/schema.prisma:ro" \
  provisioning-engine \
  sh -c 'bunx prisma migrate deploy --schema=/workspace/packages/prisma-master/schema.prisma' \
  && log "Master DB: up to date." \
  || die "Master DB migration failed. Aborting — no tenant migrations run."

# ── Step 2: Query active tenants ──────────────────────────────────
log "Querying active tenant databases..."
TENANT_DBS=$(docker exec wsp-master-db psql \
  -U "${MASTER_DB_USER}" \
  -d worksyncpro_master \
  -t -A \
  -c 'SELECT "dbName" FROM "Tenant" WHERE "isActive" = true ORDER BY "createdAt";' \
  2>/dev/null) || die "Could not query master DB for tenants."

if [[ -z "${TENANT_DBS}" ]]; then
  log "No active tenants found. Migration complete."
  exit 0
fi

TENANT_COUNT=$(echo "${TENANT_DBS}" | grep -c '\S' || true)
log "Found ${TENANT_COUNT} active tenant(s)."

# ── Step 3: Migrate each tenant DB ───────────────────────────────
SUCCEEDED=0
FAILED=0
FAILED_TENANTS=()

while IFS= read -r DB_NAME; do
  [[ -z "${DB_NAME}" ]] && continue

  log "  [${DB_NAME}] Running migrations..."
  DATABASE_URL="postgresql://${TENANT_DB_USER}:${TENANT_DB_PASSWORD}@tenant-db:5432/${DB_NAME}"

  # DBs provisioned with `db push` have no _prisma_migrations table — baseline them
  # before running migrate deploy so Prisma doesn't reject the non-empty schema.
  MIGRATION_TABLE=$(docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" wsp-tenant-db psql \
    -U "${TENANT_DB_USER}" \
    -d "${DB_NAME}" \
    -tAc "SELECT to_regclass('_prisma_migrations')" 2>/dev/null || echo "")

  if [[ -z "${MIGRATION_TABLE}" || "${MIGRATION_TABLE}" == "NULL" ]]; then
    log "  [${DB_NAME}] No migration history — baselining existing migrations..."
    MIGRATIONS=$(ls -1 "${DEPLOY_DIR}/packages/prisma-tenant/migrations/" \
      | grep -v 'migration_lock' | sort | tr '\n' ' ')

    docker compose --env-file .env run --rm --no-deps \
      -e DATABASE_URL="${DATABASE_URL}" \
      -e MIGRATIONS="${MIGRATIONS}" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/migrations:/workspace/packages/prisma-tenant/migrations:ro" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/schema.prisma:/workspace/packages/prisma-tenant/schema.prisma:ro" \
      tenant-api \
      sh -c 'for m in $MIGRATIONS; do
        bunx prisma migrate resolve --applied "$m" --schema=/workspace/packages/prisma-tenant/schema.prisma
      done' \
      2>&1 | tee -a "${LOG_FILE}" \
      && log "  [${DB_NAME}] Baseline complete." \
      || { warn "[${DB_NAME}] Baseline FAILED — skipping migrate deploy."; FAILED=$((FAILED + 1)); FAILED_TENANTS+=("${DB_NAME}"); continue; }
  fi

  if docker compose --env-file .env run --rm --no-deps \
      -e DATABASE_URL="${DATABASE_URL}" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/migrations:/workspace/packages/prisma-tenant/migrations:ro" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/schema.prisma:/workspace/packages/prisma-tenant/schema.prisma:ro" \
      tenant-api \
      sh -c 'bunx prisma migrate deploy --schema=/workspace/packages/prisma-tenant/schema.prisma' \
      2>&1 | tee -a "${LOG_FILE}"; then
    log "  [${DB_NAME}] Done."
    SUCCEEDED=$((SUCCEEDED + 1))
  else
    warn "[${DB_NAME}] Migration FAILED."
    FAILED=$((FAILED + 1))
    FAILED_TENANTS+=("${DB_NAME}")
  fi
done <<< "${TENANT_DBS}"

# ── Summary ───────────────────────────────────────────────────────
log "════════════════════════════════════════"
log "Migration complete: ${SUCCEEDED} succeeded, ${FAILED} failed."

if [[ ${FAILED} -gt 0 ]]; then
  log "Failed tenants:"
  for t in "${FAILED_TENANTS[@]}"; do
    log "  - ${t}"
  done
  log "Check logs: ${LOG_FILE}"
  exit 1
fi

log "All tenant databases are up to date."

#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# OrbitaHR — Database Migration Runner
#
# Usage: ./infra/scripts/migrate.sh
#
# Optional: ORBITAHR_DIR=/path/to/orbitahr  (defaults to ~/orbitahr)
#
# What it does:
#   1. Runs `prisma migrate deploy` on the master DB
#   2. Lists every non-deleted tenant with a dbName from the master DB
#   3. Runs `prisma migrate deploy` on each tenant database (includes suspended)
#
# Safe to re-run — prisma migrate deploy is idempotent.
# Only applies pending migrations; skips already-applied ones.
#
# Prerequisites:
#   - Infra running: docker compose -f docker-compose.infra.yml up -d
#   - App images pulled: docker compose pull (or after a deploy)
#   - /opt/orbitahr/.env with secrets
#
# First time on an existing DB (set up with db push)?
#   Run baseline.sh first to mark the init migration as applied.
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="${ORBITAHR_DIR:-${HOME}/orbitahr}"
LOG_FILE="${DEPLOY_DIR}/logs/migrate.log"
mkdir -p "${DEPLOY_DIR}/logs"

# Colors on TTY only; migrate.log stays plain text (no ANSI).
_use_color=0
[[ -t 1 ]] && _use_color=1

_ts() { date '+%Y-%m-%d %H:%M:%S'; }

log()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"; }
die()  { log "ERROR: $*"; exit 1; }
warn() { log "WARN:  $*"; }

# Plain line appended to log file (tenant status lines avoid tee so the file has no escape codes).
_log_plain() { echo "["$(_ts)"] $*" >> "${LOG_FILE}"; }

# Bold green: tenant DB migration succeeded (also logs plain copy to file).
log_tenant_migrate_ok() {
  local db="$1"
  local detail="${2:-prisma migrate deploy completed}"
  _log_plain "  [${db}] ✓ MIGRATION OK — ${detail}"
  if [[ ${_use_color} -eq 1 ]]; then
    printf '[%s]   \033[1;32m▶ %s\033[0m — \033[1;32mMIGRATION OK\033[0m — %s\n' "$(_ts)" "${db}" "${detail}"
  else
    echo "["$(_ts)"]   [${db}] ✓ MIGRATION OK — ${detail}"
  fi
}

# Bold red: tenant DB migration or baseline failed (plain copy to file).
log_tenant_migrate_fail() {
  local db="$1"
  local detail="$2"
  _log_plain "  [${db}] ✗ MIGRATION FAILED — ${detail}"
  if [[ ${_use_color} -eq 1 ]]; then
    printf '[%s]   \033[1;31m▶ %s\033[0m — \033[1;31mMIGRATION FAILED\033[0m — %s\n' "$(_ts)" "${db}" "${detail}"
  else
    echo "["$(_ts)"]   [${db}] ✗ MIGRATION FAILED — ${detail}"
  fi
}

# Baseline success (same bold-green style on TTY as migrate OK).
log_tenant_baseline_ok() {
  local db="$1"
  _log_plain "  [${db}] ✓ BASELINE OK — migration history marked applied"
  if [[ ${_use_color} -eq 1 ]]; then
    printf '[%s]   \033[1;32m▶ %s\033[0m — \033[1;32mBASELINE OK\033[0m — prisma migrate resolve completed\n' "$(_ts)" "${db}"
  else
    echo "["$(_ts)"]   [${db}] ✓ BASELINE OK — migration history marked applied"
  fi
}

log "════════════════════════════════════════"
log "OrbitaHR — Migration Runner"
log "════════════════════════════════════════"

cd "${DEPLOY_DIR}"

# ── Validate prerequisites ────────────────────────────────────────
[[ -f .env ]] || die ".env not found at ${DEPLOY_DIR}/.env"

docker inspect orbitahr-master-db --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "orbitahr-master-db is not running. Start infra: docker compose -f docker-compose.infra.yml up -d"

# ── Guard: stray entries in migrations folders ────────────────────
# prisma migrate deploy treats EVERY subdirectory as a migration — including
# dot-dirs (e.g. a manual `.backup_*` squash leftover), which sort before
# 0_init and get applied first against the wrong schema. Fail fast with a
# clear message instead of letting Prisma execute stray SQL on live DBs.
for MIG_DIR in \
  "${DEPLOY_DIR}/packages/prisma-master/migrations" \
  "${DEPLOY_DIR}/packages/prisma-tenant/migrations"; do
  STRAYS=$(find "${MIG_DIR}" -mindepth 1 -maxdepth 1 -type d \
    \( -name '.*' -o ! -exec test -f '{}/migration.sql' \; \) -print 2>/dev/null || true)
  if [[ -n "${STRAYS}" ]]; then
    die "Stray entries inside ${MIG_DIR} — move them OUT of the migrations folder (e.g. to ${DEPLOY_DIR}/backups/) and re-run:
${STRAYS}"
  fi
done

# Load env vars we need directly
MASTER_DB_USER="${MASTER_DB_USER:-}"
TENANT_DB_USER="${TENANT_DB_USER:-}"
TENANT_DB_PASSWORD="${TENANT_DB_PASSWORD:-}"

# Source .env to get vars not already in environment
set -a
# shellcheck disable=SC1091
source .env 2>/dev/null || true
set +a

MASTER_DB_USER="${MASTER_DB_USER:-orbitahr}"
TENANT_DB_USER="${TENANT_DB_USER:-orbitahr_tenant}"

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

# ── Step 2: Query all tenant DBs (not deleted; includes suspended) ─
log "Querying tenant databases from master…"
TENANT_DBS_RAW=$(
  docker exec orbitahr-master-db psql \
    -U "${MASTER_DB_USER}" \
    -d orbitahr_master \
    -t -A \
    -c 'SELECT "dbName" FROM "Tenant" WHERE "deletedAt" IS NULL AND "dbName" IS NOT NULL ORDER BY "createdAt";' \
    2>/dev/null
) || die "Could not query master DB for tenants."

# Parse lines: force a trailing newline so the last db name is never dropped by `read`.
TENANT_DB_LIST=()
while IFS= read -r line || [[ -n "${line}" ]]; do
  db="${line//$'\r'/}"
  db="${db#"${db%%[![:space:]]*}"}"
  db="${db%"${db##*[![:space:]]}"}"
  [[ -z "${db}" ]] && continue
  TENANT_DB_LIST+=("$db")
done < <(printf '%s\n' "${TENANT_DBS_RAW}")

if [[ ${#TENANT_DB_LIST[@]} -eq 0 ]]; then
  log "No tenant databases found. Migration complete."
  exit 0
fi

log "Found ${#TENANT_DB_LIST[@]} tenant database(s) to migrate."
log "  (order) ${TENANT_DB_LIST[*]}"

# ── Step 3: Migrate each tenant DB ───────────────────────────────
SUCCEEDED=0
FAILED=0
FAILED_TENANTS=()

for DB_NAME in "${TENANT_DB_LIST[@]}"; do
  log "  [${DB_NAME}] Running migrations..."
  DATABASE_URL="postgresql://${TENANT_DB_USER}:${TENANT_DB_PASSWORD}@tenant-db:5432/${DB_NAME}"

  # DBs provisioned with `db push` have no _prisma_migrations table — baseline them
  # before running migrate deploy so Prisma doesn't reject the non-empty schema.
  MIGRATION_TABLE=$(docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
    -U "${TENANT_DB_USER}" \
    -d "${DB_NAME}" \
    -tAc "SELECT to_regclass('_prisma_migrations')" 2>/dev/null || echo "")

  # A DB needs baselining when its schema already exists but its migration history
  # does not line up with the migrations folder. Two cases:
  #   (a) No _prisma_migrations table at all — DB was provisioned with `db push`.
  #   (b) History exists but predates the squash into 0_init (rows are the old
  #       pre-squash migration names). Those rows name migrations that no longer
  #       exist on disk, and 0_init reads as pending — so `migrate deploy` would
  #       try to CREATE TABLE over live tables and fail. Clear the stale rows and
  #       mark 0_init applied instead.
  # Guard both on the schema actually being present: an empty DB must run 0_init
  # for real, never be marked applied.
  NEEDS_BASELINE=""

  SCHEMA_PRESENT=$(docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
    -U "${TENANT_DB_USER}" \
    -d "${DB_NAME}" \
    -tAc "SELECT to_regclass('\"User\"')" 2>/dev/null || echo "")

  if [[ -z "${MIGRATION_TABLE}" || "${MIGRATION_TABLE}" == "NULL" ]]; then
    if [[ -n "${SCHEMA_PRESENT}" && "${SCHEMA_PRESENT}" != "NULL" ]]; then
      log "  [${DB_NAME}] No migration history — baselining existing schema..."
      NEEDS_BASELINE="1"
    fi
  else
    INIT_APPLIED=$(docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
      -U "${TENANT_DB_USER}" \
      -d "${DB_NAME}" \
      -tAc "SELECT 1 FROM \"_prisma_migrations\" WHERE migration_name = '0_init' AND rolled_back_at IS NULL LIMIT 1" \
      2>/dev/null || echo "")

    if [[ -z "${INIT_APPLIED}" && -n "${SCHEMA_PRESENT}" && "${SCHEMA_PRESENT}" != "NULL" ]]; then
      log "  [${DB_NAME}] Pre-squash migration history — clearing stale rows and baselining 0_init..."
      docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
        -U "${TENANT_DB_USER}" \
        -d "${DB_NAME}" \
        -q -c 'DELETE FROM "_prisma_migrations";' \
        2>&1 | tee -a "${LOG_FILE}" \
        || { log_tenant_migrate_fail "${DB_NAME}" "could not clear pre-squash migration history — skipping deploy for this DB"; FAILED=$((FAILED + 1)); FAILED_TENANTS+=("${DB_NAME}"); continue; }
      NEEDS_BASELINE="1"
    fi
  fi

  if [[ -n "${NEEDS_BASELINE}" ]]; then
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
      && log_tenant_baseline_ok "${DB_NAME}" \
      || { log_tenant_migrate_fail "${DB_NAME}" "baseline (migrate resolve) failed — skipping deploy for this DB"; FAILED=$((FAILED + 1)); FAILED_TENANTS+=("${DB_NAME}"); continue; }
  fi

  # Resolve any migrations stuck in a failed state (started_at set, finished_at NULL,
  # rolled_back_at NULL). Excludes already-rolled-back rows so a previous resolve + new
  # failure doesn't produce duplicate names. Parses results line-by-line — tr -d strips
  # newlines and would concatenate multiple names into one broken string.
  FAILED_MIGS_RAW=$(docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
    -U "${TENANT_DB_USER}" -d "${DB_NAME}" \
    -tAc "SELECT migration_name FROM \"_prisma_migrations\" WHERE finished_at IS NULL AND started_at IS NOT NULL AND rolled_back_at IS NULL" \
    2>/dev/null || echo "")
  while IFS= read -r MIG_NAME || [[ -n "${MIG_NAME}" ]]; do
    MIG_NAME="${MIG_NAME//$'\r'/}"
    MIG_NAME="${MIG_NAME#"${MIG_NAME%%[![:space:]]*}"}"
    MIG_NAME="${MIG_NAME%"${MIG_NAME##*[![:space:]]}"}"
    [[ -z "${MIG_NAME}" ]] && continue
    log "  [${DB_NAME}] Resolving failed migration as rolled-back: ${MIG_NAME}"
    docker compose --env-file .env run --rm --no-deps \
      -e DATABASE_URL="${DATABASE_URL}" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/migrations:/workspace/packages/prisma-tenant/migrations:ro" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/schema.prisma:/workspace/packages/prisma-tenant/schema.prisma:ro" \
      tenant-api \
      sh -c "bunx prisma migrate resolve --rolled-back \"${MIG_NAME}\" --schema=/workspace/packages/prisma-tenant/schema.prisma" \
      2>&1 | tee -a "${LOG_FILE}" \
      || warn "  [${DB_NAME}] Could not resolve failed migration '${MIG_NAME}' — deploy may still fail"
  done < <(printf '%s\n' "${FAILED_MIGS_RAW}")

  if docker compose --env-file .env run --rm --no-deps \
      -e DATABASE_URL="${DATABASE_URL}" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/migrations:/workspace/packages/prisma-tenant/migrations:ro" \
      -v "${DEPLOY_DIR}/packages/prisma-tenant/schema.prisma:/workspace/packages/prisma-tenant/schema.prisma:ro" \
      tenant-api \
      sh -c 'bunx prisma migrate deploy --schema=/workspace/packages/prisma-tenant/schema.prisma' \
      2>&1 | tee -a "${LOG_FILE}"; then
    # Migrations run as the shared superuser (TENANT_DB_USER), so new tables are owned
    # by that superuser. Re-grant all tables to the per-tenant DB owner so the app user
    # (who owns the database but not the superuser-created tables) retains access.
    DB_OWNER=$(docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
        -U "${TENANT_DB_USER}" -d "${DB_NAME}" \
        -tAc "SELECT pg_catalog.pg_get_userbyid(d.datdba) FROM pg_catalog.pg_database d WHERE d.datname = '${DB_NAME}'" \
        2>/dev/null | tr -d '[:space:]' || echo "")
    if [[ -n "${DB_OWNER}" && "${DB_OWNER}" != "${TENANT_DB_USER}" ]]; then
      docker exec -e PGPASSWORD="${TENANT_DB_PASSWORD}" orbitahr-tenant-db psql \
          -U "${TENANT_DB_USER}" -d "${DB_NAME}" \
          -c "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO \"${DB_OWNER}\"; GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO \"${DB_OWNER}\";" \
          >> "${LOG_FILE}" 2>&1 \
          || warn "  [${DB_NAME}] Could not re-grant table permissions to '${DB_OWNER}' — app may lose access to new tables"
    fi
    log_tenant_migrate_ok "${DB_NAME}"
    SUCCEEDED=$((SUCCEEDED + 1))
  else
    log_tenant_migrate_fail "${DB_NAME}" "prisma migrate deploy exited with error (see log above for this DB)"
    FAILED=$((FAILED + 1))
    FAILED_TENANTS+=("${DB_NAME}")
  fi
done

# ── Summary ───────────────────────────────────────────────────────
log "════════════════════════════════════════"
_log_plain "Migration summary: ${SUCCEEDED} tenant DB(s) succeeded, ${FAILED} failed."
if [[ ${_use_color} -eq 1 ]]; then
  printf '[%s] Summary: \033[1;32m%s succeeded\033[0m' "$(_ts)" "${SUCCEEDED}"
  [[ ${FAILED} -gt 0 ]] && printf ', \033[1;31m%s failed\033[0m' "${FAILED}"
  printf '\n'
else
  printf '[%s] Summary: %s succeeded, %s failed.\n' "$(_ts)" "${SUCCEEDED}" "${FAILED}"
fi

if [[ ${FAILED} -gt 0 ]]; then
  _log_plain "Failed tenant database(s): ${FAILED_TENANTS[*]}"
  if [[ ${_use_color} -eq 1 ]]; then
    printf '[%s]   \033[1;31mFailed DBs:\033[0m %s\n' "$(_ts)" "${FAILED_TENANTS[*]}"
  else
    echo "["$(_ts)"]   Failed DBs: ${FAILED_TENANTS[*]}"
  fi
  log "Check logs: ${LOG_FILE}"
  exit 1
fi

log "All tenant databases are up to date."

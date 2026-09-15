#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# OrbitaHR — Application Deploy Script
#
# Usage: ./infra/scripts/deploy.sh [GIT_SHA] [IMAGE_PREFIX]
#
# What this script does:
#   1. Pulls latest code from git
#   2. Pulls pre-built images from GHCR (built by CI)
#   3. Runs Prisma migrations (master DB + every tenant DB via migrate.sh)
#   4. Rolling restart: backends first, then frontends
#   5. Reloads Caddy config
#
# What it does NOT touch:
#   - master-db, tenant-db, redis, backup  (managed by docker-compose.infra.yml)
#   - Named volumes (data is always safe)
#
# Prerequisites on VPS:
#   - ~/orbitahr/.env with all secrets
#   - Infra already running: docker compose -f docker-compose.infra.yml up -d
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="${HOME}/orbitahr"
SHA="${1:-}"
REGISTRY="ghcr.io"
IMAGE_PREFIX="${2:-$(grep -oP '(?<=GHCR_IMAGE_PREFIX=).+' "${DEPLOY_DIR}/.env" 2>/dev/null || echo 'muhammadumerasif/orbitahr')}"
IMAGE_TAG="${SHA:-latest}"
LOG_FILE="/var/log/orbitahr-deploy.log"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"; }
die() { log "ERROR: $*"; exit 1; }

log "════════════════════════════════════════"
log "Starting deploy (sha=${IMAGE_TAG})"
log "════════════════════════════════════════"

cd "${DEPLOY_DIR}"

# ── Validate prerequisites ────────────────────────────────────────
[[ -f .env ]] || die ".env not found at ${DEPLOY_DIR}/.env"

# Verify infra is running — fail fast if DBs are down
docker inspect orbitahr-master-db --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "orbitahr-master-db is not running. Start infra first: docker compose -f docker-compose.infra.yml up -d"

docker inspect orbitahr-redis --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "orbitahr-redis is not running. Start infra first: docker compose -f docker-compose.infra.yml up -d"

# ── Pull latest code ──────────────────────────────────────────────
log "Pulling latest code…"
git fetch origin main
git reset --hard origin/main

# ── Pre-deploy backup (master DB) ─────────────────────────────────
BACKUP_FILE="${DEPLOY_DIR}/backups/pre-deploy-$(date +%Y%m%d-%H%M%S).sql"
mkdir -p "${DEPLOY_DIR}/backups"
log "Backing up master DB → ${BACKUP_FILE}"
docker exec orbitahr-master-db pg_dump \
  -U "$(grep -oP '(?<=MASTER_DB_USER=).+' .env 2>/dev/null || echo 'orbitahr')" \
  orbitahr_master > "${BACKUP_FILE}" \
  && log "Backup complete." \
  || log "WARN: Backup failed — continuing deploy anyway."

# ── Pull images from GHCR ─────────────────────────────────────────
APP_SERVICES=(provisioning-engine platform-api tenant-api tenant-web platform-web)

log "Pulling images (tag=${IMAGE_TAG})…"
for svc in "${APP_SERVICES[@]}"; do
  IMAGE="${REGISTRY}/${IMAGE_PREFIX}/${svc}:${IMAGE_TAG}"
  log "  ${IMAGE}"
  docker pull "${IMAGE}" || {
    log "  WARN: ${IMAGE} not found, falling back to :latest"
    docker pull "${REGISTRY}/${IMAGE_PREFIX}/${svc}:latest" \
      || die "Could not pull image for ${svc}"
  }
done

# ── Export image tag for compose ──────────────────────────────────
export IMAGE_TAG
export REGISTRY
export IMAGE_PREFIX

# ── Run migrations (master + all tenant DBs) ─────────────────────
# deploy.sh must NOT run a single `prisma migrate deploy` in tenant-api alone —
# that only touches one DATABASE_URL. infra/scripts/migrate.sh applies pending
# migrations to every tenant database listed in the master Tenant table.
log "Running database migrations (master + all tenants)…"
ORBITAHR_DIR="${DEPLOY_DIR}" bash infra/scripts/migrate.sh \
  && log "All database migrations complete." \
  || die "Migration failed — aborting deploy. Fix migrations and re-run."

# ── Rolling restart ───────────────────────────────────────────────
log "Restarting backends…"
docker compose --env-file .env up -d --no-deps --force-recreate \
  provisioning-engine platform-api tenant-api

log "Waiting 20s for backends to become healthy…"
sleep 20

log "Restarting frontends…"
docker compose --env-file .env up -d --no-deps --force-recreate \
  platform-web tenant-web

log "Reloading Caddy…"
docker compose --env-file .env exec -T caddy caddy reload \
  --config /etc/caddy/Caddyfile 2>/dev/null \
  || log "WARN: Caddy reload skipped (caddy may not be running yet)"

# ── Cleanup ───────────────────────────────────────────────────────
log "Pruning old images (>48h)…"
docker image prune -f --filter "until=48h" 2>/dev/null || true

# Keep only last 5 pre-deploy backups
ls -t "${DEPLOY_DIR}/backups"/pre-deploy-*.sql 2>/dev/null | tail -n +6 | xargs rm -f || true

log "════════════════════════════════════════"
log "Deploy complete."
log "════════════════════════════════════════"
docker compose --env-file .env ps

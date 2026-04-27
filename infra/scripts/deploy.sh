#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# WorkSyncPro — Application Deploy Script
#
# Usage: ./infra/scripts/deploy.sh [GIT_SHA] [IMAGE_PREFIX]
#
# What this script does:
#   1. Pulls latest code from git
#   2. Pulls pre-built images from GHCR (built by CI)
#   3. Runs Prisma migrations (master DB only)
#   4. Rolling restart: backends first, then frontends
#   5. Reloads Caddy config
#
# What it does NOT touch:
#   - master-db, tenant-db, redis, backup  (managed by docker-compose.infra.yml)
#   - Named volumes (data is always safe)
#
# Prerequisites on VPS:
#   - ~/worksyncpro/.env with all secrets
#   - Infra already running: docker compose -f docker-compose.infra.yml up -d
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="${HOME}/worksyncpro"
SHA="${1:-}"
REGISTRY="ghcr.io"
IMAGE_PREFIX="${2:-$(grep -oP '(?<=GHCR_IMAGE_PREFIX=).+' "${DEPLOY_DIR}/.env" 2>/dev/null || echo 'muhammadumerasif/worksyncpro')}"
IMAGE_TAG="${SHA:-latest}"
LOG_FILE="/var/log/worksyncpro-deploy.log"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"; }
die() { log "ERROR: $*"; exit 1; }

log "════════════════════════════════════════"
log "Starting deploy (sha=${IMAGE_TAG})"
log "════════════════════════════════════════"

cd "${DEPLOY_DIR}"

# ── Validate prerequisites ────────────────────────────────────────
[[ -f .env ]] || die ".env not found at ${DEPLOY_DIR}/.env"

# Verify infra is running — fail fast if DBs are down
docker inspect wsp-master-db --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "wsp-master-db is not running. Start infra first: docker compose -f docker-compose.infra.yml up -d"

docker inspect wsp-redis --format '{{.State.Status}}' 2>/dev/null | grep -q running \
  || die "wsp-redis is not running. Start infra first: docker compose -f docker-compose.infra.yml up -d"

# ── Pull latest code ──────────────────────────────────────────────
log "Pulling latest code…"
git fetch origin main
git reset --hard origin/main

# ── Pre-deploy backup (master DB) ─────────────────────────────────
BACKUP_FILE="${DEPLOY_DIR}/backups/pre-deploy-$(date +%Y%m%d-%H%M%S).sql"
mkdir -p "${DEPLOY_DIR}/backups"
log "Backing up master DB → ${BACKUP_FILE}"
docker exec wsp-master-db pg_dump \
  -U "$(grep -oP '(?<=MASTER_DB_USER=).+' .env 2>/dev/null || echo 'wsp')" \
  worksyncpro_master > "${BACKUP_FILE}" \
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

# ── Run migrations ────────────────────────────────────────────────
log "Running master DB migrations…"
docker compose --env-file .env run --rm provisioning-engine \
  sh -c 'bunx prisma migrate deploy --schema=/workspace/packages/prisma-master/schema.prisma' \
  && log "Master DB migrations done." \
  || log "WARN: Master DB migration step had no pending migrations or failed — check logs."

log "Running tenant schema migrations…"
docker compose --env-file .env run --rm tenant-api \
  sh -c 'bunx prisma migrate deploy' \
  && log "Tenant schema migrations done." \
  || log "WARN: Tenant schema migration step had no pending migrations or failed — check logs."

# ── Rolling restart ───────────────────────────────────────────────
log "Restarting backends…"
docker compose --env-file .env up -d --no-deps \
  provisioning-engine platform-api tenant-api

log "Waiting 20s for backends to become healthy…"
sleep 20

log "Restarting frontends…"
docker compose --env-file .env up -d --no-deps \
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

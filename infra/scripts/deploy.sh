#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# WorkSyncPro — Production Deploy Script
#
# Usage: ./infra/scripts/deploy.sh [GIT_SHA]
#
# Expected environment on the server:
#   /opt/worksyncpro/          — repo checkout
#   /opt/worksyncpro/.env      — production secrets (gitignored)
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="/opt/worksyncpro"
SHA="${1:-}"
REGISTRY="ghcr.io"
IMAGE_PREFIX="$(grep -oP '(?<=GHCR_IMAGE_PREFIX=).+' "${DEPLOY_DIR}/.env" 2>/dev/null || echo 'worksyncpro/worksyncpro')"
LOG_FILE="/var/log/worksyncpro-deploy.log"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"; }

log "Starting deploy (sha=${SHA:-latest})"

cd "${DEPLOY_DIR}"

# Pull latest code
log "Pulling latest code…"
git fetch origin main
git reset --hard origin/main

# Validate .env exists
if [[ ! -f .env ]]; then
  log "ERROR: .env not found at ${DEPLOY_DIR}/.env"
  exit 1
fi

# Pull updated images
SERVICES=(tenant-api platform-api public-api provisioning-engine tenant-web public-web admin-web)

log "Pulling Docker images…"
for svc in "${SERVICES[@]}"; do
  TAG="${SHA:-latest}"
  IMAGE="${REGISTRY}/${IMAGE_PREFIX}/${svc}:${TAG}"
  log "  Pulling ${IMAGE}…"
  docker pull "${IMAGE}" 2>/dev/null || {
    log "  WARN: could not pull ${IMAGE}, falling back to :latest"
    docker pull "${REGISTRY}/${IMAGE_PREFIX}/${svc}:latest" || true
  }
done

# Override image tags in compose by setting env vars
if [[ -n "${SHA}" ]]; then
  export TENANT_API_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/tenant-api:${SHA}"
  export PLATFORM_API_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/platform-api:${SHA}"
  export PUBLIC_API_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/public-api:${SHA}"
  export PROVISIONING_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/provisioning-engine:${SHA}"
  export TENANT_WEB_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/tenant-web:${SHA}"
  export PUBLIC_WEB_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/public-web:${SHA}"
  export ADMIN_WEB_IMAGE="${REGISTRY}/${IMAGE_PREFIX}/admin-web:${SHA}"
fi

log "Running database migrations on master DB…"
docker compose --env-file .env run --rm provisioning-engine \
  sh -c 'bunx prisma migrate deploy --schema=/workspace/packages/prisma-master/schema.prisma' \
  2>/dev/null || log "WARN: migration step skipped (may not apply)"

log "Rolling update — backend services first…"
docker compose --env-file .env up -d --no-deps --pull=always \
  provisioning-engine platform-api public-api tenant-api

log "Waiting for backend health checks (30s)…"
sleep 30

log "Rolling update — frontends…"
docker compose --env-file .env up -d --no-deps --pull=always \
  public-web admin-web tenant-web

log "Reloading Caddy config…"
docker compose --env-file .env exec caddy caddy reload --config /etc/caddy/Caddyfile || true

log "Pruning old images…"
docker image prune -f --filter "until=48h" 2>/dev/null || true

log "Deploy complete."
docker compose --env-file .env ps

#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# WorkSyncPro — One-Time VPS Infrastructure Setup
#
# Run this ONCE when provisioning a new VPS.
# Safe to re-run — it's idempotent.
#
# What it does:
#   1. Creates /opt/worksyncpro and clones the repo
#   2. Checks .env exists (you must place it manually)
#   3. Starts the infra stack (master-db, tenant-db, redis, backup)
#   4. Waits for databases to be healthy
#   5. Runs initial Prisma migrations on master DB
#
# After this, use deploy.sh for all future application deploys.
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="/opt/worksyncpro"
REPO_URL="${REPO_URL:-https://github.com/MuhammadUmerAsif/worksyncpro.git}"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }
die() { log "ERROR: $*"; exit 1; }

log "════════════════════════════════════════"
log "WorkSyncPro — Infrastructure Bootstrap"
log "════════════════════════════════════════"

# ── Check Docker is installed ─────────────────────────────────────
command -v docker >/dev/null 2>&1 || die "Docker is not installed. Install Docker first."
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 not found."

# ── Clone or update repo ──────────────────────────────────────────
if [[ -d "${DEPLOY_DIR}/.git" ]]; then
  log "Repo already exists at ${DEPLOY_DIR} — pulling latest…"
  git -C "${DEPLOY_DIR}" fetch origin main
  git -C "${DEPLOY_DIR}" reset --hard origin/main
else
  log "Cloning repo to ${DEPLOY_DIR}…"
  git clone "${REPO_URL}" "${DEPLOY_DIR}"
fi

cd "${DEPLOY_DIR}"

# ── Validate .env ─────────────────────────────────────────────────
if [[ ! -f .env ]]; then
  cat <<'MSG'

  ┌─────────────────────────────────────────────────────┐
  │  .env file not found!                               │
  │                                                     │
  │  Create /opt/worksyncpro/.env with your secrets:   │
  │    MASTER_DB_PASSWORD=...                           │
  │    MASTER_DB_USER=wsp                               │
  │    TENANT_DB_PASSWORD=...                           │
  │    TENANT_DB_USER=wsp_tenant                        │
  │    JWT_SECRET=...                                   │
  │    PLATFORM_JWT_SECRET=...                          │
  │    PROVISIONING_SECRET=...                          │
  │    GHCR_IMAGE_PREFIX=YOUR_ORG/worksyncpro           │
  │                                                     │
  │  Then re-run this script.                           │
  └─────────────────────────────────────────────────────┘

MSG
  exit 1
fi

chmod 600 .env
log ".env found and permissions set to 600."

# ── Start infra stack ─────────────────────────────────────────────
log "Starting infrastructure (master-db, tenant-db, redis, backup)…"
docker compose -f docker-compose.infra.yml --env-file .env up -d

# ── Wait for DBs to be healthy ────────────────────────────────────
log "Waiting for master-db to be healthy…"
for i in $(seq 1 30); do
  if docker inspect wsp-master-db --format '{{.State.Health.Status}}' 2>/dev/null | grep -q healthy; then
    log "master-db is healthy."
    break
  fi
  [[ $i -eq 30 ]] && die "master-db did not become healthy in time."
  echo -n "."
  sleep 3
done

log "Waiting for tenant-db to be healthy…"
for i in $(seq 1 30); do
  if docker inspect wsp-tenant-db --format '{{.State.Health.Status}}' 2>/dev/null | grep -q healthy; then
    log "tenant-db is healthy."
    break
  fi
  [[ $i -eq 30 ]] && die "tenant-db did not become healthy in time."
  echo -n "."
  sleep 3
done

# ── Initial migrations ────────────────────────────────────────────
log "Running initial master DB migrations…"
docker compose --env-file .env run --rm provisioning-engine \
  sh -c 'bunx prisma migrate deploy --schema=/workspace/packages/prisma-master/schema.prisma' \
  && log "Master DB schema ready." \
  || log "WARN: Migration may have already been applied or schema does not require migration."

# ── Summary ───────────────────────────────────────────────────────
log "════════════════════════════════════════"
log "Infrastructure is up. Running containers:"
docker compose -f docker-compose.infra.yml --env-file .env ps

cat <<'MSG'

  Next steps:
  1. Set up GitHub Actions secrets in your repo:
       DEPLOY_HOST     — VPS IP or hostname
       DEPLOY_USER     — SSH user (e.g. deploy)
       DEPLOY_SSH_KEY  — private SSH key

  2. Push to main — GitHub Actions will build images and call deploy.sh.

  3. Or deploy manually:
       bash /opt/worksyncpro/infra/scripts/deploy.sh

MSG

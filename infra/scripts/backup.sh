#!/bin/sh
# ─────────────────────────────────────────────────────────────────
# WorkSyncPro — Database Backup Script
# Runs via cron inside the backup container.
# ─────────────────────────────────────────────────────────────────

BACKUP_DIR="/backups"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
FILENAME="${BACKUP_DIR}/master_${TIMESTAMP}.sql.gz"

echo "[backup] Starting backup at $(date)"

# Dump master DB
pg_dump \
  -h "${MASTER_DB_HOST:-master-db}" \
  -U "${MASTER_DB_USER:-wsp}" \
  -d "${MASTER_DB_NAME:-worksyncpro_master}" \
  --no-password \
  | gzip > "${FILENAME}"

if [ $? -eq 0 ]; then
  echo "[backup] Backup written to ${FILENAME}"
else
  echo "[backup] ERROR: pg_dump failed" >&2
  exit 1
fi

# Remove backups older than retention period
find "${BACKUP_DIR}" -name "*.sql.gz" -mtime "+${RETENTION_DAYS}" -delete
echo "[backup] Pruned backups older than ${RETENTION_DAYS} days"
echo "[backup] Done"

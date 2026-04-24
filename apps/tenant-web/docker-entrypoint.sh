#!/bin/sh
# TENANT_API_URL is only used as a local-dev fallback; in production the
# browser uses the same origin and Caddy routes /api/* to tenant-api.
cat > /app/public/__ENV.js <<EOF
window.__ENV = {
  TENANT_API_URL: "${NEXT_PUBLIC_API_URL:-http://localhost:4002}",
};
EOF
exec "$@"

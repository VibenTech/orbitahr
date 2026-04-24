#!/bin/sh
# TENANT_API_URL is only used as a local-dev fallback; in production the
# URL is derived from the browser hostname (api.<slug>.<domain>).
cat > /app/public/__ENV.js <<EOF
window.__ENV = {
  TENANT_API_URL: "${NEXT_PUBLIC_API_URL:-http://localhost:4002}",
};
EOF
exec "$@"

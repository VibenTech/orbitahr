#!/bin/sh
cat > /app/public/__ENV.js <<EOF
window.__ENV = {
  TENANT_API_URL: "${NEXT_PUBLIC_API_URL:-http://localhost:4002}",
};
EOF
exec "$@"

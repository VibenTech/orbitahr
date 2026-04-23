#!/bin/sh
cat > /app/public/__ENV.js <<EOF
window.__ENV = {
  PLATFORM_API_URL: "${NEXT_PUBLIC_PLATFORM_API_URL:-http://localhost:4001}",
};
EOF
exec "$@"

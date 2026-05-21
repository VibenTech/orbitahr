FROM oven/bun:1-alpine AS deps
WORKDIR /app

# Root workspace manifest and lockfile
COPY package.json bun.lock* ./

# All workspace member package.json files — Bun needs these for workspace: resolution
COPY packages/shared-types/package.json      ./packages/shared-types/
COPY packages/shared-middleware/package.json ./packages/shared-middleware/
COPY packages/prisma-master/package.json     ./packages/prisma-master/
COPY packages/prisma-tenant/package.json     ./packages/prisma-tenant/
COPY services/tenant-api/package.json        ./services/tenant-api/
COPY services/platform-api/package.json      ./services/platform-api/
COPY services/provisioning-engine/package.json ./services/provisioning-engine/
COPY apps/admin-web/package.json             ./apps/admin-web/
COPY apps/tenant-web/package.json            ./apps/tenant-web/

# Skip postinstall (prisma generate) — not needed for the frontend build
RUN bun install --frozen-lockfile --ignore-scripts

FROM oven/bun:1-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules

# Workspace packages required at build time
COPY packages/shared-types ./packages/shared-types

# App source
COPY apps/tenant-web ./apps/tenant-web

# bun run prepends only the local node_modules/.bin (which doesn't exist here —
# all deps are hoisted to /app/node_modules). Call next directly with an absolute path.
WORKDIR /app/apps/tenant-web
RUN mkdir -p public
RUN /app/node_modules/.bin/next build

FROM oven/bun:1-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/tenant-web/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/apps/tenant-web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/tenant-web/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ || exit 1

CMD ["node", "server.js"]

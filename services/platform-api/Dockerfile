FROM oven/bun:1-alpine

WORKDIR /workspace

RUN apk add --no-cache curl

# Root package.json defines workspaces — required for local package resolution
COPY package.json ./

# Shared workspace packages
COPY packages/ ./packages/
# CMS routes share the site chrome normalizer with admin-web.
COPY apps/admin-web/lib/site-chrome.ts ./apps/admin-web/lib/site-chrome.ts

# Service source
COPY services/platform-api/ ./services/platform-api/

# Patch root package.json: remove postinstall (runs bunx prisma which fetches incompatible v7)
# and pin prisma at the root so Bun hoists it to node_modules/.bin regardless of workspace conflicts
RUN bun -e "const f='package.json',p=JSON.parse(require('fs').readFileSync(f,'utf8'));delete p.scripts.postinstall;p.dependencies=p.dependencies||{};p.dependencies.prisma='^6.15.0';p.dependencies['@prisma/client']='^6.15.0';require('fs').writeFileSync(f,JSON.stringify(p,null,2))"

# Install from workspace root so @orbitahr/* and @prisma/* packages resolve locally
RUN bun install

# Generate both Prisma clients — platform-api shared-middleware needs tenant client for getTenantDb
RUN node_modules/.bin/prisma generate --schema=packages/prisma-master/schema.prisma
RUN node_modules/.bin/prisma generate --schema=packages/prisma-tenant/schema.prisma

WORKDIR /workspace/services/platform-api

EXPOSE 4001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4001/health || exit 1

CMD ["bun", "src/index.ts"]

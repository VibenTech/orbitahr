FROM oven/bun:1-alpine

WORKDIR /workspace

RUN apk add --no-cache curl

# Root package.json defines workspaces — required for local package resolution
COPY package.json ./

# Shared workspace packages
COPY packages/ ./packages/

# Service source
COPY services/tenant-api/ ./services/tenant-api/

# Patch root package.json: remove postinstall (runs bunx prisma which fetches incompatible v7)
# and pin prisma at the root so Bun hoists it to node_modules/.bin regardless of workspace conflicts
RUN bun -e "const f='package.json',p=JSON.parse(require('fs').readFileSync(f,'utf8'));delete p.scripts.postinstall;p.dependencies=p.dependencies||{};p.dependencies.prisma='^6.15.0';p.dependencies['@prisma/client']='^6.15.0';require('fs').writeFileSync(f,JSON.stringify(p,null,2))"

# Install from workspace root so @worksyncpro/* and @prisma/* packages resolve locally
RUN bun install

# Generate both Prisma clients — tenant-api needs master client to resolve tenant DB connections
RUN node_modules/.bin/prisma generate --schema=packages/prisma-master/schema.prisma
RUN node_modules/.bin/prisma generate --schema=packages/prisma-tenant/schema.prisma

RUN mkdir -p services/tenant-api/uploads

WORKDIR /workspace/services/tenant-api

EXPOSE 4002

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4002/health || exit 1

# Run directly — PORT and all env vars come from docker-compose
CMD ["bun", "src/server.ts"]

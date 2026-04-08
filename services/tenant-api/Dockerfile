FROM oven/bun:1-alpine

WORKDIR /app

RUN apk add --no-cache curl

# Copy workspace shared packages
COPY packages/ /workspace/packages/
COPY services/tenant-api/package.json ./
COPY services/tenant-api/bun.lock* ./

RUN bun install

COPY services/tenant-api/ .

# Generate Prisma client
RUN bunx prisma generate

# Build the application
RUN bun run build 2>/dev/null || true

# Create uploads directory
RUN mkdir -p /app/uploads

EXPOSE 4002

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4002/health || exit 1

CMD ["bun", "run", "start"]

FROM oven/bun:1-alpine

WORKDIR /app

RUN apk add --no-cache curl

# Copy workspace shared packages first (needed for build)
COPY packages/ /workspace/packages/
COPY services/platform-api/package.json ./

RUN bun install

COPY services/platform-api/ .

RUN bun run build 2>/dev/null || true

EXPOSE 4001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4001/health || exit 1

CMD ["bun", "src/index.ts"]

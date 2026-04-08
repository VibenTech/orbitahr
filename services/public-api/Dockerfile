FROM oven/bun:1-alpine

WORKDIR /app

RUN apk add --no-cache curl

# Copy workspace shared packages first
COPY packages/ /workspace/packages/
COPY services/public-api/package.json ./

RUN bun install

COPY services/public-api/ .

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4000/health || exit 1

CMD ["bun", "src/index.ts"]

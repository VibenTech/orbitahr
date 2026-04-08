FROM oven/bun:1-alpine

WORKDIR /app

RUN apk add --no-cache curl postgresql-client

# Copy workspace shared packages first
COPY packages/ /workspace/packages/
COPY services/provisioning-engine/package.json ./

RUN bun install

COPY services/provisioning-engine/ .

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:5000/health || exit 1

CMD ["bun", "src/index.ts"]

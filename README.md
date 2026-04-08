# WorkSyncPro

Multi-tenant HRMS SaaS platform. Each tenant gets an isolated PostgreSQL database. The codebase is a Bun monorepo with separate apps and services deployed via Docker + Caddy.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Caddy (reverse proxy)                    │
│  worksyncpro.com  →  public-web   (marketing)                   │
│  admin.*          →  admin-web    (platform admin)              │
│  <slug>.*         →  tenant-web   (HRMS app)                    │
│  api.<slug>.*     →  tenant-api   (tenant REST API)             │
│  api.*            →  public-api   (demo form, slug lookup)      │
│  platform-api.*   →  platform-api (super-admin API)             │
└─────────────────────────────────────────────────────────────────┘

Services (backend):
  provisioning-engine  port 5000  — creates/destroys tenant DBs
  platform-api         port 4001  — tenant management, metrics
  public-api           port 4000  — demo requests, tenant lookup
  tenant-api           port 4002  — all HRMS logic (auth, attendance, payroll…)

Apps (frontend):
  public-web   port 3002  — marketing landing page + demo form
  admin-web    port 3003  — super-admin dashboard
  tenant-web   port 3000  — full HRMS UI (login, dashboard, employees…)

Data:
  master-db   PostgreSQL 16  — platform metadata (tenants, demo requests, admins)
  tenant-db   PostgreSQL 16  — one DB per tenant (each has its own schema)
  redis       Redis 7        — Prisma client cache, session data
```

### Tenant isolation

No `companyId` exists anywhere in the tenant-api or tenant schemas. The **database connection IS the tenant boundary**. Caddy extracts the subdomain (`<slug>.worksyncpro.com`) and sets `X-Tenant-Slug` on every request. The `getTenantDbMiddleware` in `packages/shared-middleware` resolves the Prisma client for that slug and attaches it to `req.db`. Every service method accepts `db: PrismaClient` as its last parameter.

---

## Monorepo layout

```
worksyncpro/
  apps/
    tenant-web/        Next.js 14 — HRMS app for tenants
    public-web/        Next.js 15 — public marketing site
    admin-web/         Next.js 15 — platform super-admin UI
  services/
    tenant-api/        Bun + Express — all HRMS REST endpoints
    platform-api/      Bun + Express — tenant management API
    public-api/        Bun + Express — public endpoints
    provisioning-engine/ Bun + Express — DB provisioning
  packages/
    shared-types/      TypeScript types shared across all services
    shared-middleware/ getTenantDb, requirePlatformAuth, featureFlags
    prisma-master/     Prisma schema for the master DB
    prisma-tenant/     Prisma schema for each tenant DB
  infra/
    caddy/Caddyfile    Reverse proxy configuration
    scripts/
      deploy.sh        Rolling deployment script
      backup.sh        Nightly pg_dump cron script
  .github/workflows/
    deploy.yml         CI: type-check → build images → SSH deploy
```

---

## Local development

### Prerequisites
- [Bun](https://bun.sh) ≥ 1.1
- [Docker](https://docker.com) + Docker Compose
- PostgreSQL client (optional, for direct DB access)

### Setup

```bash
# 1. Clone and enter repo
git clone <repo> worksyncpro && cd worksyncpro

# 2. Copy env file and fill in secrets
cp .env.example .env
# Edit .env — at minimum set all *_PASSWORD and *_SECRET values

# 3. Start all containers
docker compose up -d

# 4. Run master DB migrations
docker compose exec platform-api bunx prisma db push \
  --schema=/workspace/packages/prisma-master/schema.prisma

# 5. Provision a test tenant
curl -X POST http://localhost:5000/provision \
  -H "x-provisioning-secret: <PROVISIONING_SECRET>" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "demo",
    "name": "Demo Company",
    "adminEmail": "admin@demo.com",
    "adminPassword": "password123",
    "plan": "STARTER",
    "features": ["attendance","payroll","leave","communication"]
  }'

# 6. Access apps
#   Tenant HRMS:  http://localhost:3000  (use slug "demo" in dev login)
#   Admin UI:     http://localhost:3003
#   Public site:  http://localhost:3002
```

### Running services individually (without Docker)

```bash
# tenant-api
cd services/tenant-api && bun run dev

# platform-api
cd services/platform-api && bun src/index.ts

# public-api
cd services/public-api && bun src/index.ts

# provisioning-engine
cd services/provisioning-engine && bun src/index.ts

# tenant-web
cd apps/tenant-web && bun run dev        # http://localhost:3000

# public-web
cd apps/public-web && bun run dev        # http://localhost:3002

# admin-web
cd apps/admin-web && bun run dev         # http://localhost:3003
```

---

## Environment variables

See [.env.example](.env.example) for all variables. Required secrets:

| Variable | Purpose |
|---|---|
| `MASTER_DB_PASSWORD` | Master PostgreSQL password |
| `TENANT_DB_PASSWORD` | Tenant PostgreSQL password |
| `JWT_SECRET` | Signs tenant-api JWTs |
| `PLATFORM_JWT_SECRET` | Signs platform-api JWTs |
| `PROVISIONING_SECRET` | Shared secret between platform-api and provisioning-engine |

---

## Key flows

### Tenant provisioning
1. Admin fills "New Tenant" form in admin-web
2. `admin-web` → `POST /api/platform/tenants` (platform-api)
3. platform-api calls `POST /provision` (provisioning-engine) with the shared secret
4. provisioning-engine creates a new PostgreSQL database `tenant_<slug>`, runs migrations, seeds an admin user
5. A `Tenant` record is written to the master DB with the `secretsPath` pointing to the DB credentials
6. The tenant is immediately reachable at `https://<slug>.worksyncpro.com`

### Tenant request lifecycle
1. `GET/POST https://api.<slug>.worksyncpro.com/...`
2. Caddy sets `X-Tenant-Slug: <slug>` header
3. `getTenantDbMiddleware` reads the slug, looks up the tenant in master DB, resolves the Prisma client for that tenant's DB
4. Controller calls `getDb(req)` to get the scoped PrismaClient
5. All queries run against the tenant's isolated DB — no `companyId` needed

---

## Deployment

Push to `main` triggers the GitHub Actions workflow:
1. TypeScript type-check
2. Build and push Docker images to GHCR
3. SSH into the server and run `infra/scripts/deploy.sh`

The deploy script does a rolling update — backend services first, then frontends — with a health-check wait between.

### Server setup (first time)

```bash
# On the server
mkdir -p /opt/worksyncpro
cd /opt/worksyncpro
git clone <repo> .
cp .env.example .env && nano .env   # fill in all secrets

# Start everything
docker compose up -d

# Run master DB migrations once
docker compose exec provisioning-engine \
  bunx prisma db push --schema=/workspace/packages/prisma-master/schema.prisma
```

---

## Roles

| Role | Scope |
|---|---|
| `ADMIN` | Full access within their tenant |
| `HR` | Employees, attendance, payroll, job postings |
| `MANAGER` | Own department — team, projects, tasks |
| `EMPLOYEE` | Own profile, attendance, leave, assigned tasks |

Platform super-admins use a separate JWT (`PLATFORM_JWT_SECRET`) and never touch tenant data directly.

---

## Running tests

```bash
cd services/tenant-api && bun test
```

Tests hit a real test database — do not mock Prisma. See [`.claude/rules/testing.md`](.claude/rules/testing.md).

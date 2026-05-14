# WorkSyncPro v1

Multi-tenant HRMS SaaS platform. Each tenant gets an isolated PostgreSQL database. The codebase is a Bun monorepo with separate apps and services deployed via Docker + Caddy.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Caddy (reverse proxy)                    │
│  worksyncpro.com  →  platform-web  (marketing site + /demo)     │
│  admin.*          →  platform-web  (/login, /dashboard, ...)    │
│  <slug>.*         →  tenant-web    (HRMS app)                   │
│  api.<slug>.*     →  tenant-api    (tenant REST API)            │
│  platform-api.*   →  platform-api  (admin + public API)         │
└─────────────────────────────────────────────────────────────────┘

Services (backend):
  provisioning-engine  port 5000  — creates/destroys tenant DBs
  platform-api         port 4001  — /api/platform/* (admin, metrics, tenants)
                                  — /api/public/*   (demo form, tenant lookup)
  tenant-api           port 4002  — all HRMS logic (auth, attendance, payroll…)

Apps (frontend):
  platform-web   port 3003  — marketing site + platform admin dashboard (merged)
                               (public)/ → landing page, /demo
                               (admin)/  → /login, /dashboard, /tenants, /demo-requests
  tenant-web     port 3000  — full HRMS UI (login, dashboard, employees…)

Data:
  master-db   PostgreSQL 16  — platform metadata (tenants, demo requests, admins)
  tenant-db   PostgreSQL 16  — one DB per tenant (each has its own schema)
  redis       Redis 7        — Prisma client cache, session data
```

### Tenant isolation

No `companyId` exists anywhere in the tenant-api or tenant schemas. The **database connection IS the tenant boundary**. Caddy extracts the subdomain (`<slug>.worksyncpro.com`) and sets `X-Tenant-Slug` on every request. The `getTenantDbMiddleware` in `packages/shared-middleware` resolves the Prisma client for that slug and attaches it to `req.db`. Every service method accepts `db: PrismaClient` as its last parameter.

### Public vs. platform API routes

Both live in `services/platform-api` on port 4001:

| Prefix | Auth | Rate limit | Purpose |
|---|---|---|---|
| `/api/platform/*` | `PLATFORM_JWT_SECRET` bearer token | none | Admin operations (tenants, admins, metrics) |
| `/api/public/*` | none | 30 req / 15 min | Demo form submissions, tenant slug lookup |

---

## Monorepo layout

```
worksyncpro/
  apps/
    tenant-web/        Next.js 14 — HRMS app for tenants
    admin-web/         Next.js 15 — marketing site + platform admin UI
                         app/(public)/  → landing page, demo form
                         app/(admin)/   → login, dashboard, tenants, demo-requests
  services/
    tenant-api/        Bun + Express — all HRMS REST endpoints
    platform-api/      Bun + Express — platform admin + public API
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
#   Tenant HRMS:   http://localhost:3000  (use slug "demo" in dev login)
#   Platform admin: http://localhost:3003/login
#   Marketing site: http://localhost:3003
```

### Running services individually (without Docker)

```bash
# tenant-api
cd services/tenant-api && bun run dev

# platform-api  (serves both /api/platform/* and /api/public/*)
cd services/platform-api && bun src/index.ts

# provisioning-engine
cd services/provisioning-engine && bun src/index.ts

# tenant-web
cd apps/tenant-web && bun run dev        # http://localhost:3000

# platform-web  (marketing site + admin dashboard)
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
| `RESEND_API_KEY` | Resend email API key (demo request notifications) |
| `PLATFORM_NOTIFY_EMAIL` | Email address to notify on new demo requests |

### Public job board API (embedding careers on external sites)

Tenant API exposes rate-limited, **GET-only** listings at `/api/public/jobs/v1/...`, plus **`POST /api/public/jobs/v1/applications`** protected by a per-tenant **apply secret** (rotate from **Jobs → Career API** in tenant-web when `recruitment` is enabled).

| Variable | Where | Purpose |
|---|---|---|
| `TRUST_PROXY_HOPS` | **tenant-api** | How many reverse-proxy hops Express trusts (`X-Forwarded-*`) when deriving the client IP for rate limits. Default `1` (one proxy, e.g. Caddy). |
| `NEXT_PUBLIC_TENANT_JOB_API_BASE` | **tenant-web** (build-time) | Optional absolute base URL for docs/snippets in the Career API panel (e.g. `https://api.demo.worksyncpro.com`). Omit to use the browser origin (same host as the HR app). **Next.js inlines `NEXT_PUBLIC_*` at build time**—set it before `bun run build` / image build. |

Example (local dev, career page on the same host as tenant-web):

```bash
# .env — no extra vars needed; panel uses https://<slug>.localhost or your dev host.
```

Example (external marketing site calling the tenant API directly):

```bash
# tenant-web .env at build time (or Docker build ARG before `bun run build`)
NEXT_PUBLIC_TENANT_JOB_API_BASE=https://api.acme.worksyncpro.com
```

---

## Key flows

### Tenant provisioning
1. Admin fills "New Tenant" form at `platform-web /tenants`
2. `platform-web` → `POST /api/platform/tenants` (platform-api)
3. platform-api calls `POST /provision` (provisioning-engine) with the shared secret
4. provisioning-engine creates a new PostgreSQL database `tenant_<slug>`, runs migrations, seeds an admin user
5. A `Tenant` record is written to the master DB with the `secretsPath` pointing to the DB credentials
6. The tenant is immediately reachable at `https://<slug>.worksyncpro.com`

### Demo request flow
1. Visitor fills the form at `platform-web /demo`
2. `platform-web` → `POST /api/public/demo` (platform-api, rate-limited)
3. platform-api creates a `DemoRequest` record and sends email notifications via Resend
4. Platform admin reviews and acts on it at `/demo-requests` in the admin dashboard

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

Platform super-admins log in at `/login` on the platform-web and use a separate JWT (`PLATFORM_JWT_SECRET`). They never touch tenant data directly.

---

## Running tests

```bash
cd services/tenant-api && bun test
```

Tests hit a real test database — do not mock Prisma. See [`.claude/rules/testing.md`](.claude/rules/testing.md).

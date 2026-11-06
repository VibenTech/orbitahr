# OrbitaHR v1

Multi-tenant HRMS SaaS platform. Each tenant gets an isolated PostgreSQL database. The codebase is a Bun monorepo with separate apps and services deployed via Docker + Caddy.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Caddy (reverse proxy)                    │
│  orbitahr.app  →  platform-web  (marketing site + /demo)     │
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

No `companyId` exists anywhere in the tenant-api or tenant schemas. The **database connection IS the tenant boundary**. Caddy extracts the subdomain (`<slug>.orbitahr.app`) and sets `X-Tenant-Slug` on every request. The `getTenantDbMiddleware` in `packages/shared-middleware` resolves the Prisma client for that slug and attaches it to `req.db`. Every service method accepts `db: PrismaClient` as its last parameter.

### Public vs. platform API routes

Both live in `services/platform-api` on port 4001:

| Prefix | Auth | Rate limit | Purpose |
|---|---|---|---|
| `/api/platform/*` | `PLATFORM_JWT_SECRET` bearer token | none | Admin operations (tenants, admins, metrics) |
| `/api/public/*` | none | 30 req / 15 min | Demo form submissions, tenant slug lookup |

---

## Monorepo layout

```
orbitahr/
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
- Node.js 20+ and npm
- Docker with the existing `localdb` and `localredis` containers running
- PostgreSQL client (optional, for direct DB access)

### Setup

```bash
# 1. Clone and enter repo
git clone <repo> orbitahr && cd orbitahr

# 2. Copy env file and set development secrets
cp .env.example .env
# The database URLs reach localdb through 127.0.0.1:55432.
# Set *_SECRET values to random strings of 32+ chars.

# 3. Install every workspace, generate Prisma clients, migrate and seed both
#    databases, then start all five apps/services as local processes.
npm run dev

# Access apps
#   Tenant HRMS:   http://localhost:3000  (use slug "dev" in dev login)
#   Platform admin: http://localhost:3003/login
#   Marketing site: http://localhost:3003
#   Tenant API:     http://localhost:4002/health
#   Platform API:   http://localhost:4001/health
#   Provisioning:   http://localhost:5000/health
```

`npm run dev` runs the application processes directly on your machine. It does not start the application Docker Compose stack. It uses the existing `localdb` container, creates `orbitahr_master` and `tenant_default` there if needed, and uses the existing `localredis` service. The tenant seed creates the local demo workspace and admin account (`admin@orbitahr.app` / `password`); the platform admin uses the credentials from `PLATFORM_ADMIN_EMAIL` and `PLATFORM_ADMIN_PASSWORD` in `.env`. Use these seeded credentials only for local development.

If startup stops at database preparation, the runner checks Docker's engine,
starts the existing database container if it is stopped, and waits for PostgreSQL
before checking databases. Docker commands time out after 15 seconds rather than
waiting indefinitely. If the engine does not respond, open or restart Docker
Desktop, wait for the engine to be ready, then rerun `npm run dev`. A missing
container must be restored separately; the runner does not replace containers or
delete database data.

The default host database port is `55432`, leaving `5432` available for a native
PostgreSQL installation. When `localdb` has no matching published port,
`LOCALDB_PROXY_PORT=55432` enables the `orbitahr-localdb-proxy` container, bound
only to `127.0.0.1`. This forwards connections to the existing database without
recreating it. The first run may download `alpine/socat`. Keep `LOCALDB_PORT`,
`LOCALDB_PROXY_PORT`, both database URL ports, and `TENANT_DB_PORT` consistent.
If `localdb` already publishes the desired port, the runner uses that directly.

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
| `TENANT_JOB_API_PUBLIC_BASE` | **tenant-web** (runtime) | Optional HTTPS origin override for Career API snippets (example: separate `api.` host). Omit to derive from **`X-Forwarded-Host`** / **`X-Forwarded-Proto`** or the request URL (see **`GET /api/tenant-context`** → `jobApiPublicBaseUrl`). Set in `.env` or Docker Compose; **no rebuild** required. |

Example (local dev, reverse proxy forwards the browser host):

```bash
# Usually nothing to set — the Jobs panel resolves the public URL at request time.
```

Example (public API hostname differs from tenant-web):

```bash
# Root .env (picked up by docker compose for tenant-web) or Kubernetes env
TENANT_JOB_API_PUBLIC_BASE=https://api.acme.orbitahr.app
```

---

## Key flows

### Tenant provisioning
1. Admin fills "New Tenant" form at `platform-web /tenants`
2. `platform-web` → `POST /api/platform/tenants` (platform-api)
3. platform-api calls `POST /provision` (provisioning-engine) with the shared secret
4. provisioning-engine creates a new PostgreSQL database `tenant_<slug>`, runs migrations, seeds an admin user
5. A `Tenant` record is written to the master DB with the `secretsPath` pointing to the DB credentials
6. The tenant is immediately reachable at `https://<slug>.orbitahr.app`

### Demo request flow
1. Visitor fills the form at `platform-web /demo`
2. `platform-web` → `POST /api/public/demo` (platform-api, rate-limited)
3. platform-api creates a `DemoRequest` record and sends email notifications via Resend
4. Platform admin reviews and acts on it at `/demo-requests` in the admin dashboard

### Tenant request lifecycle
1. `GET/POST https://api.<slug>.orbitahr.app/...`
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
mkdir -p /opt/orbitahr
cd /opt/orbitahr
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

Fine-grained access is managed per tenant in **Settings → Roles & Permissions**. Clocking in/out is a separate **Time Clock** permission (`time-clock:create`), granted by default to the Employee, People Manager and HR Manager roles but not to Super Admin — workspace owners who punch enable it on their role.

Platform super-admins log in at `/login` on the platform-web and use a separate JWT (`PLATFORM_JWT_SECRET`). They never touch tenant data directly.

---

## Running tests

```bash
cd services/tenant-api && bun test
```

Tests hit a real test database — do not mock Prisma. See [`.claude/rules/testing.md`](.claude/rules/testing.md).

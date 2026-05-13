# WorkSyncPro — Claude Instructions

## Project Overview
WorkSyncPro is a **multi-tenant SaaS HRMS** built as a Bun monorepo. Each tenant gets an isolated PostgreSQL database — there is no `companyId` anywhere in tenant code. The monorepo contains separate apps and services.

```
apps/
  tenant-web/      Next.js 14 — HRMS UI (shadcn/ui)
  admin-web/       Next.js 15 — marketing site + platform admin UI (merged)
                     (public)/ → landing page, /demo
                     (admin)/  → /login, /dashboard, /tenants, /demo-requests

services/
  tenant-api/      Bun + Express — all HRMS endpoints (port 4002)
  platform-api/    Bun + Express — platform admin + public endpoints (port 4001)
                     /api/platform/* — protected by PLATFORM_JWT_SECRET
                     /api/public/*   — rate-limited, no auth
  provisioning-engine/ Bun + Express — DB provisioning (port 5000)

packages/
  shared-types/    TypeScript types
  shared-middleware/ getTenantDb, requirePlatformAuth, featureFlags
  prisma-master/   Prisma schema for master DB
  prisma-tenant/   Prisma schema for each tenant DB
```

## Critical: Use Bun, Not Node/npm/pnpm
- Always use `bun` / `bunx` — never `node`, `npm`, `npx`, or `pnpm`
- Exception: Next.js standalone server (`node server.js`) in Docker images
- Bun is installed at `~/.bun/bin/bun` on this server — add to PATH if needed: `export PATH="$HOME/.bun/bin:$PATH"`

## Critical: Before Every Git Push — Delete node_modules
Before committing and pushing code, always remove `node_modules` directories to keep the repository clean:
```bash
find . -name "node_modules" -type d -prune -exec rm -rf {} + 2>/dev/null || true
```
Run this from the repo root before `git add` / `git push`. Never commit `node_modules`.

## Critical: Database Changes Always Require Migrations

**Never use `prisma db push` for schema changes.** Always create a named migration so the change is tracked, reviewable, and safely replayable on production.

### Tenant DB (packages/prisma-tenant)
```bash
cd packages/prisma-tenant
bun x prisma migrate dev --name <descriptive_name>   # creates migration + applies it locally
bun x prisma generate                                 # regenerate client after schema change
```

### Master DB (packages/prisma-master)
```bash
cd packages/prisma-master
bun x prisma migrate dev --name <descriptive_name>
bun x prisma generate
```

Migration naming convention — use snake_case, describe what changed:
```
add_task_priorities_to_project
change_task_priority_to_string
add_kanban_columns_json_field
```

Migration files live in `packages/prisma-tenant/migrations/` and `packages/prisma-master/migrations/` and must be committed with the schema change.

**`prisma db push` is banned** — it skips the migration history, making it impossible to safely apply changes to other tenant DBs or roll back.

## Build & Dev Commands

### tenant-api (`cd services/tenant-api`)
```bash
bun run dev          # dev server with hot reload (port 4002)
bun run start        # production
bun x prisma generate                              # regenerate Prisma client
bun x prisma migrate dev --name <name>            # create + apply a migration (preferred)
bun run db:seed      # seed demo data
bun run db:setup     # full DB setup
```

### platform-api / provisioning-engine
```bash
bun src/index.ts     # run directly
```

### Apps (`cd apps/<app-name>`)
```bash
bun run dev          # Next.js dev server
bun run build        # production build
bun run lint         # ESLint
```

### Full Stack
```bash
docker compose up -d    # starts all services
```

## Architecture — Tenant Isolation

**The database connection IS the tenant boundary.** No `companyId` exists on any model.

1. Caddy receives a request for `<slug>.worksyncpro.com`
2. Sets `X-Tenant-Slug: <slug>` header
3. `getTenantDbMiddleware` (shared-middleware) reads the slug, looks up the Tenant in master DB, resolves/caches a PrismaClient for that tenant's DB, attaches it to `req.db`
4. Controllers call `getDb(req)` to get the scoped client
5. All service methods accept `db: PrismaClient` as their **last parameter**

In local dev (no Caddy): tenant-web login page has a "Workspace Slug" input field. The slug is stored as a cookie and sent as `X-Tenant-Slug` on every API request.

## Key Conventions

### tenant-api Services
```ts
// ALL service methods follow this pattern — db is ALWAYS last
async getEmployees(filters: EmployeeFilters, db: PrismaClient) {
  return db.user.findMany({ where: filters });
}
```

### tenant-api Controllers
```ts
// Controllers extract db from req and pass it down
export const listEmployees = async (req: Request, res: Response) => {
  const db = getDb(req);   // throws 500 if req.db is not set
  const data = await employeeService.getEmployees(filters, db);
  res.json({ success: true, data });
};
```

### Response format (tenant-api + platform-api)
```ts
// Success
res.json({ success: true, data: result, message?: "..." });

// Error
res.status(400).json({ success: false, message: "...", errors?: [...] });
```

### Prisma
- **Never** use `companyId` in where clauses — it doesn't exist
- `attendanceRules` and `payrollSettings` are singletons per tenant: use `findFirst()` not `findUnique({ where: { companyId } })`
- Always omit `password` from User queries using `select`
- Use `prisma.$transaction([...])` for multi-step operations

### platform-api
- Use `masterPrisma` (connected to master DB) — not tenant DBs
- Authentication via `PLATFORM_JWT_SECRET` (separate from tenant JWT)
- `requirePlatformAuth` middleware protects all non-auth platform routes

### Frontend — tenant-web
- App Router only — no Pages Router patterns
- Use shadcn/ui components from `components/ui/`
- Custom hooks in `hooks/` for API calls
- `lib/api.ts` — fetch wrapper, auto-injects `X-Tenant-Slug` and `Authorization` headers
- `lib/stores/auth-store.ts` — Zustand store, persists token in cookie

### Frontend — admin-web (platform-web)
- No shadcn/ui — plain Tailwind CSS
- Route groups: `(public)/` for the marketing site, `(admin)/` for the platform dashboard
- `lib/api.ts` — fetch wrapper, uses `platform_token` cookie
- `lib/auth-store.ts` — Zustand store, hits `/api/platform/auth/login`
- `components/shell.tsx` — shared sidebar + topbar layout component (admin only)
- Public pages (`/`, `/demo`) use `NEXT_PUBLIC_PLATFORM_API_URL` to reach `/api/public/*`

## Ports
| Service | Port |
|---|---|
| tenant-web | 3000 |
| admin-web (platform-web) | 3003 |
| platform-api | 4001 |
| tenant-api | 4002 |
| provisioning-engine | 5000 |
| master-db | 5432 |
| tenant-db | 5433 |
| redis | 6379 |

## Roles & Access (within a tenant)
| Role | Access |
|---|---|
| ADMIN | Full access within the tenant |
| HR | Employees, attendance, payroll, job postings |
| MANAGER | Own department — team, projects, tasks |
| EMPLOYEE | Own profile, attendance, leave, assigned tasks |

Platform super-admins log in to the admin section of admin-web (/login) using a separate `PLATFORM_JWT_SECRET`-signed JWT. They never interact with tenant data directly — they manage the Tenant records in the master DB.

## Security Rules
- Never expose password hashes (`select` to omit in all User queries)
- `JWT_SECRET` — signs tenant user tokens
- `PLATFORM_JWT_SECRET` — signs platform admin tokens (never mix these)
- `PROVISIONING_SECRET` — shared secret between platform-api and provisioning-engine
- CORS restricted per service via env var

## Environment Variables
See `.env.example` at repo root. Key vars:

```
MASTER_DB_PASSWORD      # master PostgreSQL password
TENANT_DB_PASSWORD      # tenant PostgreSQL password
JWT_SECRET              # tenant JWT signing secret
PLATFORM_JWT_SECRET     # platform admin JWT signing secret
PROVISIONING_SECRET     # provisioning engine shared secret
RESEND_API_KEY          # Resend email API key
```

# OrbitaHR — Claude Instructions

## Project Overview
OrbitaHR is a **multi-tenant SaaS HRMS** built as a Bun monorepo. Each tenant gets an isolated PostgreSQL database — there is no `companyId` anywhere in tenant code. The monorepo contains separate apps and services.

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

**Never use `prisma db push` for schema changes.** Always create a named migration so the change is tracked, reviewable, and safely replayable across every tenant DB and production.

**Never run migrations manually in this repo.** Create the migration file (`bun run db:migrate:new`), commit it, and push to `main`. CI/CD executes it automatically:
- `migrate.yml` fires on push to `main` when any file under `packages/prisma-tenant/migrations/**` or `packages/prisma-master/migrations/**` changes.
- It SSHs into the VPS and runs `infra/scripts/migrate.sh`, which applies pending migrations to **both** the master DB and **every** tenant DB.
- `deploy.yml` also runs `migrate.sh` as the first step of every production deploy, so schema and app are always in sync.

### How migrations run per environment

| Environment | Who runs migrations | How |
|---|---|---|
| **development** | Automatic on server start | `server.ts` calls `prisma migrate deploy` before Express starts, gated on `NODE_ENV === 'development'` |
| **production** | CI/CD pipeline only | `migrate.yml` triggers `infra/scripts/migrate.sh` via SSH when migration files are pushed to `main` |

### Development flow — when you change the schema

```bash
# 1. Edit packages/prisma-tenant/schema.prisma (or prisma-master)

# 2. Create a named migration — generates SQL + applies it to local dev DB
cd services/tenant-api
bun run db:migrate:new  # wraps: prisma migrate dev (prompts for migration name)

# 3. Regenerate the Prisma client
bun run db:generate

# 4. Commit BOTH the schema AND the new migrations/ folder
git add packages/prisma-tenant/migrations/ packages/prisma-tenant/schema.prisma
```

The next time any developer runs `bun run dev`, `server.ts` automatically applies pending
migrations to their local DB — no manual steps needed.

### Production flow — automatic via CI/CD

- `migrate.yml` fires when a migration file is pushed to `main`
- It SSHs into the VPS and runs `infra/scripts/migrate.sh`
- `migrate.sh` runs `prisma migrate deploy` on the master DB and **every** tenant DB
- No manual intervention required

### Master DB (packages/prisma-master)

```bash
cd packages/prisma-master
bun x prisma migrate dev --name <descriptive_name>
bun x prisma generate
```

### Migration naming — snake_case, describe the change

```
add_task_priorities_to_project
change_task_priority_to_string
add_kanban_columns_json_field
```

Migration files in `packages/prisma-tenant/migrations/` and `packages/prisma-master/migrations/`
**must be committed alongside the schema change** — never one without the other.

**`prisma db push` is permanently banned** — it skips migration history, making changes
impossible to replay on other tenant DBs or roll back safely.

## Build & Dev Commands

### tenant-api (`cd services/tenant-api`)
```bash
bun run dev                  # dev server — auto-runs pending migrations first (NODE_ENV=development)
bun run start                # production start — migrations handled by CI/CD, not here
bun run db:migrate:new       # create a new named migration from schema drift (interactive)
bun run db:migrate:deploy    # apply pending migrations manually (non-interactive)
bun run db:generate          # regenerate Prisma client after schema change
bun run db:seed              # seed demo data
bun run db:setup             # full DB setup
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

1. Caddy receives a request for `<slug>.orbitahr.app`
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

### RBAC — Permission Matrix
Every feature must be gated and visible in **Settings → Roles & Permissions**. When you add a new module, route, or action:
1. Add `requirePermission('<module>:<action>')` (or `requireAnyPermission([...])`) to every route in `services/tenant-api/src/routes/<feature>.ts`. Actions are `view | create | edit | delete | approve | export` (see `PermissionAction` in `schema.prisma`).
2. Add `<module>` to `RBAC_MODULE_IDS` in `packages/shared-types/src/rbacSeed.ts` — this is the single source of truth for the module catalog, consumed by both the seed script and the frontend.
3. Mirror the same module (with its field list, for field-level visibility) in `MODULES` in `apps/tenant-web/src/lib/orbita/rbac.ts`.
4. If the feature should be on by default for an existing system role (Super Admin, HR Manager, People Manager, Employee), add it to `buildSystemRoles()` in `rbacSeed.ts`.

A feature isn't done until an admin can restrict or grant access to it from Roles & Permissions — don't ship an ungated route. It also isn't done until `docs/modules/<module>.md` describes it (purpose, actors, workflow, business rules, known gaps); after changing routes or default roles run `bun run scripts/gen-module-docs.ts` to regenerate the endpoint and default-access tables (`--check` fails if they're stale). Role/Position CRUD lives in `services/tenant-api/src/services/roleService.ts` and `positionService.ts`; permission resolution (what a logged-in user can actually do) is computed in `utils/effectivePermissions.ts` and cached per-request in `EffectivePermissionCache` — call `invalidateEffectivePermissions()` after any Role/Permission/PositionPermission/RoleAssignment mutation.

Departments (`services/tenant-api/src/services/departmentService.ts`, managed from Settings → Departments) are workspace master data, not their own RBAC module — writes are gated by `settings:edit`, same as Positions.

**Self-service punching is its own module: `time-clock`.** Check-in, check-out and break start/end (`POST /api/attendance/check-in|check-out|break/start|break/end`) require `time-clock:create`; `GET /api/attendance/today` accepts `time-clock:create` or `attendance:view`. Do **not** gate punching on `attendance:create` — that key means "record attendance for anyone" (HR manual entry, or an employee's own manual entry at `own` scope via `assertWriteScope`), and tying the punch clock to it put a check-in widget in front of every admin.
- `time-clock` is **create-only**. Per-module action limits live in `RBAC_MODULE_ACTIONS` (`rbacSeed.ts`), mirrored by `actions` on the module in `MODULES` (`rbac.ts`); `validatePermissionInput` rejects any other action and the Roles & Permissions matrix renders unsupported cells as `—`. Use the same mechanism for any future module that doesn't support the full action set.
- Default grants: Employee, People Manager and HR Manager hold `time-clock:create` (`own`). **Super Admin does not** — owners opt in by enabling Time Clock on their role in Roles & Permissions.
- The punch card (`apps/tenant-web/src/features/attendance/live-punch-card.tsx`, also the `punch-clock` dashboard panel) checks for an *explicit* `time-clock:create` rule in `user.permissionRules` and **deliberately bypasses `useCan()`**, which short-circuits to `true` for Super Admins. It also renders nothing for logins with no linked employee profile.
- Because a `Permission` row is unique on `(roleId, module, action)`, one role can't hold the same module/action at two scopes — split a capability into a new module (as here) rather than trying to express it with a second scope.

Creating an Employee (`employeeService.create`) also creates/links a `User` login by default (email reused if one already exists in this tenant DB) — an initial password is optional; omit it to leave the account `INVITED` until an admin sets one via `POST /api/employees/:id/set-password`. Pass `createLogin: false` to opt out. A Role can be assigned inline from the employee wizard (`roleId` field) — this requires the actor to hold `settings:edit`, since role assignment is a permissions action, not an employee-record edit.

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
- **TanStack libraries (React Query, `@tanstack/react-virtual`, etc.):** the project relies on TanStack. Whenever you implement or change anything that depends on a TanStack library, you MUST verify it actually works end-to-end — do not just wire it up and assume it's correct. For `@tanstack/react-virtual` specifically: the scroll element needs a definite bounded height and the inner container's height must come from `getTotalSize()`; if measurement doesn't resolve inside a flex/popover layout, the container won't overflow and scrolling/scrollbars silently break. Test the real interaction (scroll, fetch, mutation) in the browser, and prefer a plain implementation when virtualization isn't clearly needed.
- **Career API (public jobs):** `GET /api/tenant-context` returns `jobApiPublicBaseUrl` (runtime server resolution). Override with **`TENANT_JOB_API_PUBLIC_BASE`** env on tenant-web — do **not** use `NEXT_PUBLIC_*` for that. Cross-origin browser CORS for tenant-api **`/api/public/jobs/*`** is configured per workspace in **`job_board_settings.allowed_cors_origins`** (Jobs → Career API), not via deploy env.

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
MASTER_DB_PASSWORD              # master PostgreSQL password
TENANT_DB_PASSWORD              # tenant PostgreSQL password
JWT_SECRET                      # tenant JWT signing secret
PLATFORM_JWT_SECRET             # platform admin JWT signing secret
PROVISIONING_SECRET             # provisioning engine shared secret
RESEND_API_KEY                  # Resend email API key
TENANT_JOB_API_PUBLIC_BASE      # tenant-web runtime — optional HTTPS origin for public job URLs in HR UI snippets
```

`.cursor/rules/orbitahr.mdc` summarizes architecture and Cursor-specific conventions (mirrors much of this file).

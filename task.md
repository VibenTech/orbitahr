You are a senior SaaS engineer. We are rebuilding WorkSyncPro from its current
single-tenant codebase into a fully containerized multi-tenant SaaS platform,
deployed on a VPS using Docker. This is pre-launch — no production data to
preserve. Breaking changes are allowed.

Read the ENTIRE existing codebase before writing a single line of code.
Understand every model, service, route, middleware, and frontend page.
Then execute the phases below in order. Stop after each phase, report
what was done, and wait for approval before proceeding.

════════════════════════════════════════════
ARCHITECTURE (fixed — do not deviate)
════════════════════════════════════════════

CONTAINERS (7 total):
  caddy               reverse proxy, wildcard SSL, subdomain routing
  app                 single Next.js — all 3 UIs via route groups
  api                 single Express — all 3 namespaces via route prefixes
  provisioning        Node service — tenant DB creation, migrations, seeding
  postgres            single container, multiple databases
  redis               cache, Prisma client registry, job queue
  backup              nightly pg_dump cron

FRONTEND — one Next.js app, three route groups:
  app/(public)/       worksyncpro.com          marketing + demo form
  app/(admin)/        admin.worksyncpro.com    super admin dashboard
  app/(tenant)/       *.worksyncpro.com        all existing HRMS pages

BACKEND — one Express app, three route namespaces:
  /api/public/*       no auth — demo requests, slug lookup
  /api/platform/*     platform JWT — tenant management, provisioning
  /api/*              tenant JWT + dynamic Prisma — all HRMS logic

TENANT ISOLATION MODEL:
  - One Postgres container, one database per tenant
    (platform_db, tenant_acme, tenant_beta, tenant_corp ...)
  - Each tenant DB has its own Postgres user + password
  - Credentials stored as per-tenant secrets files:
    /run/secrets/tenants/{slug}.env  containing DATABASE_URL
  - Dynamic Prisma client per tenant, cached in memory by slug
  - No companyId on any model — the database IS the isolation boundary
  - Feature flags stored as String[] on Tenant record in master DB

MIGRATION RULE (non-negotiable, applies to every phase):
  Every schema change produces TWO migration artifacts:

  1. prisma/master/migrations/{timestamp}_{name}/migration.sql
     Run: cd prisma/master && npx prisma migrate dev

  2. prisma/tenant/migrations/{timestamp}_{name}/migration.sql
     Run: scripts/migrate-all-tenants.ts (see Phase 3)

  Never skip either. Never apply one without the other.

════════════════════════════════════════════
PHASE 1 — REPO RESTRUCTURE
════════════════════════════════════════════

Restructure into this layout. Move existing files — do not rewrite logic yet.

worksyncpro/
  app/                         Next.js root
    (public)/
      page.tsx                 landing + demo form
      layout.tsx
    (admin)/
      login/page.tsx
      dashboard/page.tsx
      tenants/
        page.tsx
        [id]/page.tsx
      demo-requests/page.tsx
      admins/page.tsx
      layout.tsx
    (tenant)/
      login/page.tsx
      layout.tsx
      dashboard/               move existing pages here
      employees/
      payroll/
      attendance/
      leave/
      recruitment/
      performance/
      settings/
      ... (all other existing pages)
    middleware.ts              hostname → route group resolver

  server/                      Express root
    routes/
      public.ts                /api/public/*
      platform.ts              /api/platform/*
      tenant.ts                /api/* (all existing routes)
    middleware/
      auth.ts
      tenantResolver.ts
      tenantDb.ts
      featureFlags.ts
    services/                  move all existing services here
    controllers/               move all existing controllers here
    lib/
      prismaClient.ts          dynamic tenant client factory
      redis.ts                 Redis client singleton
    app.ts

  prisma/
    master/
      schema.prisma            platform_db schema
      migrations/
    tenant/
      schema.prisma            per-tenant schema (existing models)
      migrations/

  provisioning/
    src/
      provision.ts
      deprovision.ts
      index.ts
    Dockerfile

  scripts/
    migrate-all-tenants.ts
    backup.sh
    deploy.sh
    seed-plans.ts

  infra/
    Caddyfile
    docker-compose.yml
    docker-compose.prod.yml
    Dockerfile.app
    Dockerfile.api
    Dockerfile.backup

  .github/
    workflows/
      deploy.yml

  .env.example
  CLAUDE.md
  README.md

Move all existing backend code into server/
Move all existing frontend code into app/(tenant)/
After restructure: verify TypeScript compiles with tsc --noEmit.
Report every file moved and its new location.

════════════════════════════════════════════
PHASE 2 — PRISMA SCHEMAS
════════════════════════════════════════════

2A. prisma/master/schema.prisma
    Platform database — never stores HR data.

    datasource db {
      provider = "postgresql"
      url      = env("MASTER_DATABASE_URL")
    }

    generator client {
      provider = "prisma-client-js"
      output   = "../../node_modules/.prisma/master-client"
    }

    model Tenant {
      id             String    @id @default(cuid())
      slug           String    @unique
      name           String
      subdomain      String    @unique
      customDomain   String?   @unique
      plan           PlanType  @default(FREE)
      isActive       Boolean   @default(true)
      trialEndsAt    DateTime?
      dbName         String    @unique
      dbUser         String    @unique
      secretsPath    String    @unique
      features       String[]  @default([])
      maxUsers       Int       @default(10)
      billingEmail   String?
      adminEmail     String
      createdAt      DateTime  @default(now())
      updatedAt      DateTime  @updatedAt
    }

    model DemoRequest {
      id                String            @id @default(cuid())
      companyName       String
      contactName       String
      email             String
      phone             String?
      companySize       String?
      message           String?
      status            DemoRequestStatus @default(NEW)
      notes             String?
      convertedTenantId String?
      createdAt         DateTime          @default(now())
      updatedAt         DateTime          @updatedAt
    }

    model PlatformAdmin {
      id           String    @id @default(cuid())
      email        String    @unique
      passwordHash String
      name         String
      isActive     Boolean   @default(true)
      lastLoginAt  DateTime?
      createdAt    DateTime  @default(now())
      updatedAt    DateTime  @updatedAt
    }

    model Plan {
      id           String   @id @default(cuid())
      name         PlanType @unique
      monthlyPrice Float
      maxUsers     Int
      features     String[]
    }

    enum PlanType { FREE STARTER GROWTH ENTERPRISE }

    enum DemoRequestStatus {
      NEW CONTACTED APPROVED REJECTED CONVERTED
    }

2B. prisma/tenant/schema.prisma
    Deployed to every tenant database.

    datasource db {
      provider = "postgresql"
      url      = env("TENANT_DATABASE_URL")
    }

    generator client {
      provider = "prisma-client-js"
      output   = "../../node_modules/.prisma/tenant-client"
    }

    Take all existing models from the current schema and:
    - REMOVE the Company model entirely
    - REMOVE companyId field from every single model
    - REMOVE every @relation that points to Company
    - Keep all other models, fields, relations, and enums exactly as they are
    - Keep the User model with its existing role enum
    - Keep all existing indexes and constraints

    The tenant schema has no knowledge of other tenants.
    No platform tables. No cross-tenant references.

2C. Generate migrations for both schemas:

    Master:
      cd prisma/master
      npx prisma migrate dev --name "init_master"
      npx prisma generate

    Tenant:
      cd prisma/tenant
      npx prisma migrate dev --name "init_tenant"
      npx prisma generate

    Both migration.sql files must be committed.
    Report the exact SQL generated in each.

2D. Create scripts/seed-plans.ts
    Seeds the Plan table in master DB with:
      FREE:        $0/mo,  10 users,  ["core_hrms"]
      STARTER:     $49/mo, 25 users,  ["core_hrms","attendance","leave"]
      GROWTH:      $99/mo, 100 users, ["core_hrms","attendance","leave",
                                       "payroll","recruitment"]
      ENTERPRISE:  $299/mo, 500 users, ["core_hrms","attendance","leave",
                                        "payroll","recruitment",
                                        "performance","analytics",
                                        "api_access","custom_branding"]
    Run with: npx ts-node scripts/seed-plans.ts

════════════════════════════════════════════
PHASE 3 — MIGRATION RUNNER
════════════════════════════════════════════

Create scripts/migrate-all-tenants.ts

This script runs prisma migrate deploy against every active tenant DB.
Must be idempotent. Must never stop mid-run.

import { masterPrisma } from '../server/lib/masterPrisma'
import { execSync } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'
import * as dotenv from 'dotenv'

async function migrateAllTenants() {
  const tenants = await masterPrisma.tenant.findMany({
    where: { isActive: true },
    select: { slug: true, dbName: true, secretsPath: true }
  })

  console.log(`Migrating ${tenants.length} tenant databases...`)

  const results = { success: [], failed: [] }

  for (const tenant of tenants) {
    try {
      const secretsFile = fs.readFileSync(tenant.secretsPath, 'utf-8')
      const parsed = dotenv.parse(secretsFile)
      const dbUrl = parsed.DATABASE_URL

      if (!dbUrl) throw new Error('DATABASE_URL not found in secrets file')

      execSync(
        `npx prisma migrate deploy --schema=prisma/tenant/schema.prisma`,
        {
          env: { ...process.env, TENANT_DATABASE_URL: dbUrl },
          stdio: 'pipe'
        }
      )

      results.success.push(tenant.slug)
      console.log(`✓ ${tenant.slug}`)
    } catch (err) {
      results.failed.push({ slug: tenant.slug, error: err.message })
      console.error(`✗ ${tenant.slug}: ${err.message}`)
    }
  }

  console.log(`\nDone. Success: ${results.success.length}, Failed: ${results.failed.length}`)

  if (results.failed.length > 0) {
    console.error('Failed tenants:', results.failed)
    process.exit(1)
  }
}

migrateAllTenants()

Add to package.json scripts:
  "migrate:master":  "cd prisma/master && npx prisma migrate deploy"
  "migrate:tenants": "npx ts-node scripts/migrate-all-tenants.ts"
  "migrate:all":     "npm run migrate:master && npm run migrate:tenants"
  "migrate:dev":     "cd prisma/master && npx prisma migrate dev"

════════════════════════════════════════════
PHASE 4 — SERVER MIDDLEWARE
════════════════════════════════════════════

4A. server/lib/masterPrisma.ts
    Singleton PrismaClient for master DB.
    Import from .prisma/master-client
    Export as masterPrisma.

4B. server/lib/redis.ts
    Redis client using ioredis.
    Read REDIS_URL from env.
    Export as redisClient.
    Handle connection errors gracefully.

4C. server/lib/prismaClient.ts
    Dynamic tenant Prisma client factory.

    const clientCache = new Map<string, PrismaClient>()

    export async function getTenantDb(slug: string): Promise<PrismaClient> {
      if (clientCache.has(slug)) return clientCache.get(slug)!

      const secretsPath = `/run/secrets/tenants/${slug}.env`

      if (!fs.existsSync(secretsPath)) {
        throw new Error(`Secrets file not found for tenant: ${slug}`)
      }

      const parsed = dotenv.parse(fs.readFileSync(secretsPath, 'utf-8'))
      const dbUrl = parsed.DATABASE_URL

      if (!dbUrl) throw new Error(`DATABASE_URL missing for tenant: ${slug}`)

      const client = new PrismaClient({
        datasources: { db: { url: dbUrl } }
      })

      await client.$connect()
      clientCache.set(slug, client)
      return client
    }

    export async function disconnectTenantDb(slug: string): Promise<void> {
      const client = clientCache.get(slug)
      if (client) {
        await client.$disconnect()
        clientCache.delete(slug)
      }
    }

    Cache invalidation: also store slug in Redis set "connected_tenants"
    so on server restart we can log which tenants were active.

4D. server/middleware/auth.ts

    authenticateTenantJwt
      Reads Authorization: Bearer {token}
      Verifies with JWT_SECRET
      Expected payload: { userId, email, role, tenantSlug }
      Attaches to req.user
      Returns 401 if missing or invalid

    authenticatePlatformJwt
      Reads Authorization: Bearer {token}
      Verifies with PLATFORM_JWT_SECRET
      Expected payload: { adminId, email, role: 'SUPER_ADMIN' }
      Attaches to req.platformAdmin
      Returns 401 if missing or invalid

4E. server/middleware/tenantResolver.ts

    resolveTenant (middleware)
      Reads X-Tenant-Slug header (injected by Caddy from subdomain)
      Looks up Tenant in master DB by slug
      Caches result in Redis for 5 minutes: key = "tenant:ctx:{slug}"
      If not found: 404 { error: "Workspace not found" }
      If isActive === false: 403 { error: "Workspace is suspended" }
      If trialEndsAt is past AND plan === FREE:
        402 { error: "Trial expired", upgradeUrl: "worksyncpro.com/#pricing" }
      Attaches to req.tenant (full Tenant record)

4F. server/middleware/tenantDb.ts

    attachTenantDb (middleware)
      Reads req.tenant.slug (set by resolveTenant)
      Calls getTenantDb(slug)
      Attaches PrismaClient to req.db
      Next() on success, 500 on error

4G. server/middleware/featureFlags.ts

    requireFeature(featureName: string)
      Returns middleware
      Checks req.tenant.features.includes(featureName)
      Returns 403 on failure:
        { error: "Feature not available on your plan",
          feature: featureName,
          plan: req.tenant.plan }

    checkUserLimit (middleware)
      Counts active users in req.db
      Compares to req.tenant.maxUsers
      Returns 403 if at or over limit:
        { error: "User limit reached", limit: req.tenant.maxUsers,
          current: count }

4H. Standard middleware pipeline for ALL /api/* routes
    (not /api/public/* or /api/platform/*):

    authenticateTenantJwt
    → resolveTenant
    → attachTenantDb
    → requireFeature('core_hrms')  ← every tenant must have this
    → [route-specific middleware]
    → controller

    Apply requireFeature to these specific route groups:
    /api/payroll/*      → requireFeature('payroll')
    /api/recruitment/*  → requireFeature('recruitment')
    /api/performance/*  → requireFeature('performance')
    /api/analytics/*    → requireFeature('analytics')

    Apply checkUserLimit to:
    POST /api/employees
    POST /api/users/invite  (if exists)

════════════════════════════════════════════
PHASE 5 — PROVISIONING SERVICE
════════════════════════════════════════════

provisioning/src/provision.ts

Standalone Express service on port 5001.
Internal only — never exposed via Caddy.
All routes require header: X-Provisioning-Secret matching PROVISIONING_SECRET env.

POST /provision
Body: { slug, name, adminEmail, adminPassword, plan, features, maxUsers }

Implement with these exact steps. Each step must succeed before the next begins.
On any failure: run full rollback then return error.

STEP 1 — Validate input
  slug: /^[a-z0-9-]{3,30}$/ — alphanumeric + hyphens, 3-30 chars
  Check slug does not exist in master Tenant table
  Check no Postgres database named tenant_{slug} exists:
    SELECT 1 FROM pg_database WHERE datname = 'tenant_{slug}'
  adminEmail: valid email format
  adminPassword: minimum 8 chars

STEP 2 — Generate credentials
  const dbName     = `tenant_${slug}`
  const dbUser     = `${slug}_user`
  const dbPassword = crypto.randomBytes(32).toString('hex')
  const dbUrl      = `postgresql://${dbUser}:${dbPassword}@postgres:5432/${dbName}`

STEP 3 — Create Postgres database and user
  Connect as superuser using POSTGRES_SUPERUSER + POSTGRES_SUPERUSER_PASSWORD
  Execute sequentially:
    CREATE USER "{dbUser}" WITH PASSWORD '{dbPassword}';
    CREATE DATABASE "{dbName}" OWNER "{dbUser}";
    GRANT ALL PRIVILEGES ON DATABASE "{dbName}" TO "{dbUser}";
    \c {dbName}
    GRANT ALL ON SCHEMA public TO "{dbUser}";
  Wrap in try/catch — on error set rollback flag

STEP 4 — Write secrets file
  Directory: /run/secrets/tenants/ (must exist, created by Docker volume)
  File: /run/secrets/tenants/{slug}.env
  Content:
    DATABASE_URL=postgresql://{dbUser}:{dbPassword}@postgres:5432/{dbName}
    TENANT_SLUG={slug}
    TENANT_NAME={name}
  fs.writeFileSync with mode 0o600
  Verify file is readable after writing

STEP 5 — Run Prisma migrations
  execSync with timeout of 60 seconds:
    TENANT_DATABASE_URL={dbUrl} npx prisma migrate deploy \
      --schema=/app/prisma/tenant/schema.prisma
  If exit code !== 0: log stderr, set rollback flag

STEP 6 — Seed default tenant data
  Instantiate PrismaClient with dbUrl
  Create in order:
    Admin user:
      email: adminEmail
      passwordHash: await bcrypt.hash(adminPassword, 12)
      role: ADMIN
    Departments: ['Engineering', 'HR', 'Finance', 'Operations', 'Sales']
    Leave types: ['Annual Leave', 'Sick Leave', 'Emergency Leave', 'Unpaid Leave']
    Attendance rules: copy from existing seed logic in the codebase
  Disconnect client after seeding

STEP 7 — Register tenant in master DB
  masterPrisma.tenant.create({
    data: {
      slug, name,
      subdomain: `${slug}.worksyncpro.com`,
      plan, features, maxUsers,
      dbName, dbUser,
      secretsPath: `/run/secrets/tenants/${slug}.env`,
      adminEmail,
      isActive: true,
      trialEndsAt: plan === 'FREE'
        ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        : null
    }
  })

STEP 8 — Return
  { success: true, tenantId, slug,
    subdomain: `${slug}.worksyncpro.com`,
    adminEmail }

ROLLBACK (call on any step 3-7 failure):
  async function rollback(slug, dbName, dbUser) {
    try { await sql`DROP DATABASE IF EXISTS "${dbName}"` } catch {}
    try { await sql`DROP USER IF EXISTS "${dbUser}"` } catch {}
    try {
      const f = `/run/secrets/tenants/${slug}.env`
      if (fs.existsSync(f)) fs.unlinkSync(f)
    } catch {}
    try {
      await masterPrisma.tenant.deleteMany({ where: { slug } })
    } catch {}
    console.error(`Rollback complete for tenant: ${slug}`)
  }

POST /deprovision
Body: { slug }

Steps:
  1. Fetch tenant from master DB — 404 if not found
  2. Set isActive = false immediately
  3. Call disconnectTenantDb(slug) from client cache
  4. DROP DATABASE IF EXISTS tenant_{slug}
  5. DROP USER IF EXISTS {slug}_user
  6. Delete /run/secrets/tenants/{slug}.env
  7. Delete Tenant record from master DB
  Return { success: true }

GET /health
  { status: 'ok', timestamp: new Date().toISOString() }

Also create the migration artifact:
  Both prisma/master and prisma/tenant migrations are unaffected by
  provisioning — provisioning uses prisma migrate deploy which applies
  existing migration files. No new migration needed for this phase.

════════════════════════════════════════════
PHASE 6 — API ROUTES
════════════════════════════════════════════

6A. server/routes/public.ts  — /api/public/*
    No auth on any route.

    POST /api/public/demo-request
      Validate: companyName, contactName, email required
      Save DemoRequest with status NEW
      Send confirmation email via Resend to requester
      Send notification to PLATFORM_ADMIN_EMAIL
      Return 201 { success: true }

    GET /api/public/tenant/:slug
      Look up Tenant by slug in master DB
      Return ONLY: { name, slug, subdomain }
      Never return: dbName, dbUser, secretsPath, passwords
      404 if not found
      403 { error: "Workspace unavailable" } if isActive false

    GET /api/public/health
      { status: 'ok', uptime: process.uptime() }

6B. server/routes/platform.ts  — /api/platform/*
    All routes require authenticatePlatformJwt.

    Auth:
    POST /api/platform/auth/login
      Find PlatformAdmin by email in master DB
      bcrypt.compare password
      Sign JWT with PLATFORM_JWT_SECRET, 8h expiry
      Payload: { adminId, email, role: 'SUPER_ADMIN' }
      Return { token, admin: { id, email, name } }

    GET /api/platform/auth/me
      Return req.platformAdmin

    Bootstrap on server startup:
      If PlatformAdmin count === 0:
        Create from PLATFORM_ADMIN_EMAIL + PLATFORM_ADMIN_PASSWORD env vars
        bcrypt hash rounds=12
        console.log('Platform admin bootstrapped:', email)

    Demo requests:
    GET    /api/platform/demo-requests
      Query: ?status=NEW&page=1&limit=20
      Return paginated list ordered by createdAt desc

    GET    /api/platform/demo-requests/:id

    PUT    /api/platform/demo-requests/:id
      Body: { status?, notes? }

    POST   /api/platform/demo-requests/:id/convert
      Body: { slug, plan, features, maxUsers, adminPassword }
      Suggest slug from companyName (lowercase, hyphenated, deduplicated)
      POST to provisioning service: http://provisioning:5001/provision
        with X-Provisioning-Secret header
      On success: update DemoRequest status to CONVERTED
                  set convertedTenantId
      Return new tenant details
      Show meaningful error if provisioning fails

    Tenants:
    GET    /api/platform/tenants
      Return all tenants with computed userCount
      userCount: call getTenantDb(slug), count users in tenant DB
      Fields: id, slug, name, plan, isActive, features,
              maxUsers, userCount, createdAt, trialEndsAt

    GET    /api/platform/tenants/:id
      Full tenant record + userCount + recentActivity

    POST   /api/platform/tenants
      Body: { slug, name, adminEmail, adminPassword, plan,
              features, maxUsers }
      POST to provisioning service /provision
      Return created tenant

    PUT    /api/platform/tenants/:id
      Updatable: plan, features, isActive, maxUsers, customDomain
      If isActive → false: call disconnectTenantDb(slug)
      Invalidate Redis tenant context cache: del "tenant:ctx:{slug}"
      Write new migration for master DB if any schema change involved:
        npx prisma migrate dev --name "update_tenant_{slug}"

    POST   /api/platform/tenants/:id/suspend
      isActive = false
      disconnectTenantDb(slug)
      Invalidate Redis cache

    POST   /api/platform/tenants/:id/activate
      isActive = true
      Invalidate Redis cache

    DELETE /api/platform/tenants/:id
      POST to provisioning service /deprovision
      Return { success: true }

    POST   /api/platform/tenants/:id/impersonate
      getTenantDb(slug) — find first ADMIN user in tenant DB
      Generate JWT signed with JWT_SECRET, 1hr expiry
      Payload: { userId, email, role: 'ADMIN', tenantSlug: slug,
                 impersonatedBy: req.platformAdmin.email }
      Return { token, tenantUrl: `https://${tenant.subdomain}` }

    Platform admins:
    GET    /api/platform/admins
    POST   /api/platform/admins
      Body: { email, password, name }
      bcrypt hash rounds=12
    PUT    /api/platform/admins/:id
    DELETE /api/platform/admins/:id
      Cannot delete own account

    Metrics:
    GET /api/platform/metrics
      {
        totalTenants, activeTenants, suspendedTenants, trialTenants,
        totalDemoRequests, newDemoRequests,
        planBreakdown: { FREE, STARTER, GROWTH, ENTERPRISE },
        recentTenants: last 5 by createdAt
      }

6C. server/routes/tenant.ts  — /api/*
    All existing HRMS routes go here.
    Middleware stack: authenticateTenantJwt → resolveTenant
                      → attachTenantDb → requireFeature('core_hrms')

    Update ALL existing controllers:
      Replace every instance of:
        prisma.anything.findMany({ where: { companyId: req.user.companyId }})
      With:
        req.db.anything.findMany({ where: {} })
        or with actual relevant filters (userId, departmentId etc)

      Replace every instance of:
        prisma.anything.create({ data: { ...data, companyId: ... }})
      With:
        req.db.anything.create({ data: { ...data } })

      Replace every import of PrismaClient or prisma singleton with req.db

    Auth within tenant:
    POST /api/auth/login
      Use req.db to find user by email
      bcrypt.compare password
      JWT payload: { userId, email, role, tenantSlug: req.tenant.slug }
      No companyId in JWT — not needed anymore
      Return { token, user: { id, email, role, name } }

    Remove entirely:
      POST /api/auth/signup  (tenants created by admin only)
      Any company creation endpoint
      Any companyId references in request bodies or responses

    Keep all other existing routes exactly as they are,
    just updating prisma → req.db and removing companyId filters.

════════════════════════════════════════════
PHASE 7 — NEXT.JS MIDDLEWARE + FRONTEND
════════════════════════════════════════════

7A. app/middleware.ts
    Runs on every request before any route handler.

    import { NextRequest, NextResponse } from 'next/server'

    export function middleware(req: NextRequest) {
      const hostname = req.headers.get('host') || ''
      const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN

      const isLocal = hostname.includes('localhost')
                   || hostname.includes('127.0.0.1')

      let tenantSlug: string | null = null

      if (isLocal) {
        tenantSlug = req.nextUrl.searchParams.get('tenant')
                  || req.headers.get('x-tenant-slug')
                  || process.env.NEXT_PUBLIC_DEV_TENANT_SLUG
                  || null
      } else {
        if (hostname === appDomain || hostname === `www.${appDomain}`) {
          return NextResponse.rewrite(new URL('/public' + req.nextUrl.pathname, req.url))
        }
        if (hostname === `admin.${appDomain}`) {
          return NextResponse.rewrite(new URL('/admin' + req.nextUrl.pathname, req.url))
        }
        const parts = hostname.split('.')
        if (parts.length >= 3) {
          tenantSlug = parts[0]
        }
      }

      if (tenantSlug) {
        const res = NextResponse.rewrite(
          new URL('/tenant' + req.nextUrl.pathname, req.url)
        )
        res.headers.set('x-tenant-slug', tenantSlug)
        return res
      }

      return NextResponse.next()
    }

    export const config = {
      matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
    }

7B. app/(public)/page.tsx
    Clean landing page. Build from scratch.

    Sections in order:
      1. Navbar: logo + "Request Demo" CTA button only. No login link.
      2. Hero: headline, subheadline, "Request Demo" button
      3. Features: 6 feature cards (HR, Attendance, Payroll, Recruitment,
                   Performance, Analytics) with icon + title + description
      4. Pricing: 4 plan cards (FREE/STARTER/GROWTH/ENTERPRISE)
                  Each shows: price, user limit, feature list, CTA button
      5. Demo form section (id="demo"):
           Fields: Company Name*, Your Name*, Work Email*,
                   Phone, Company Size (dropdown), Message
           POST to /api/public/demo-request
           Loading state while submitting
           Success state: "Thank you! We'll be in touch within 24 hours."
           Error state: show error message
      6. Footer: logo, tagline, copyright

    No login link anywhere on this page.
    No signup link anywhere on this page.

7C. app/(admin)/login/page.tsx
    Email + password form.
    POST to /api/platform/auth/login
    Store JWT in localStorage as 'platform_token'
    On success: redirect to /dashboard
    On error: show error message

    app/(admin)/layout.tsx
    Check localStorage for 'platform_token' on mount
    Verify token is not expired (decode and check exp)
    If missing or expired: redirect to /login
    Render sidebar navigation:
      Dashboard, Demo Requests, Tenants, Admins
    All API calls include Authorization: Bearer {platform_token}

    app/(admin)/dashboard/page.tsx
    Fetch /api/platform/metrics
    Show:
      4 stat cards: Total Tenants, Active, Trials, New Demo Requests
      Recent tenants table: name, plan badge, status badge, created date
      New demo requests table: company, contact, email, date

    app/(admin)/demo-requests/page.tsx
    Table with columns: Company, Contact, Email, Size, Date, Status badge
    Status filter dropdown
    Click row → expand inline detail with:
      Notes textarea (auto-save on blur)
      Status dropdown
      "Convert to Tenant" button → opens modal
    Convert modal fields:
      Slug (auto-populated from company name, editable)
        Show preview: {slug}.worksyncpro.com
      Plan (select)
      Max users (number, pre-filled from plan)
      Feature flags (checkbox grid, pre-checked from plan)
      Admin email (pre-filled from demo request email)
      Admin password (with show/hide toggle, generate button)
    On submit: POST /api/platform/demo-requests/:id/convert
    Show progress spinner with message "Setting up workspace..."
    On success: show green banner with tenant URL + copy button

    app/(admin)/tenants/page.tsx
    Table: Name, Slug, Plan badge, Status badge, Users, Trial ends, Created
    Filters: plan, status (active/suspended/trial)
    "New Tenant" button → same modal as Convert
    Click tenant name → navigate to /tenants/:id

    app/(admin)/tenants/[id]/page.tsx
    Left column — tenant info:
      Name, slug, subdomain (clickable link), plan, status,
      created date, trial end date, user count
    Center column — feature flags:
      Grid of toggle switches, one per feature
      Label each with feature name
      Toggle auto-saves: PUT /api/platform/tenants/:id
      Show which features are included in current plan (dimmed if from plan)
    Right column — actions:
      Plan selector dropdown
      Max users input
      Impersonate button → opens tenant URL in new tab with token
      Suspend / Activate button (toggle)
      Delete button (confirm dialog: type slug to confirm)

    app/(admin)/admins/page.tsx
    Table: Name, Email, Status, Last login, Created
    "Add Admin" button → inline form: name, email, password
    Deactivate button per row (cannot deactivate self)

7D. app/(tenant)/login/page.tsx
    On mount:
      Read x-tenant-slug from headers (server component) or
      from window.location.hostname in client
      GET /api/public/tenant/:slug
      If 404: show "Workspace not found" full-page error
      If 403: show "Workspace suspended" full-page error
      Show tenant name in page title and form header

    Login form: email, password
    POST to /api/auth/login
    Store JWT in localStorage as 'tenant_token'
    Set x-tenant-slug header on all subsequent requests
    On success: redirect to /dashboard

    app/(tenant)/layout.tsx
    All existing layout logic kept as-is
    Add: read tenantSlug from hostname or header
    Add: include x-tenant-slug header on all API calls
    Replace: any company-switching UI with nothing
    Replace: any companyId references with tenantSlug

    All other app/(tenant)/ pages:
    Keep existing pages exactly as they are.
    Only change: update any API call that references companyId
    to remove that reference. The slug is handled by middleware.

7E. File upload handling in frontend:
    All upload endpoints: include x-tenant-slug header
    Files are stored server-side at:
    /data/uploads/tenants/{slug}/{category}/{filename}

════════════════════════════════════════════
PHASE 8 — DOCKER CONFIGURATION
════════════════════════════════════════════

8A. infra/Caddyfile

{
  email {$ACME_EMAIL}
}

{$APP_DOMAIN} {
  handle /api/public/* {
    reverse_proxy api:4000
  }
  handle {
    reverse_proxy app:3000
  }
}

admin.{$APP_DOMAIN} {
  handle /api/platform/* {
    reverse_proxy api:4000
  }
  handle {
    reverse_proxy app:3000
  }
}

*.{$APP_DOMAIN} {
  @is_tenant `{labels.3} != '' && {labels.3} != 'admin' && {labels.3} != 'www'`
  handle @is_tenant {
    request_header X-Tenant-Slug {labels.3}
    handle /api/* {
      reverse_proxy api:4000
    }
    handle {
      reverse_proxy app:3000
    }
  }
}

Note: {labels.3} extracts the first subdomain part from *.domain.com
Caddy injects X-Tenant-Slug header — tenant-api and Next.js both read it.
Auto SSL for all subdomains including wildcards via ZeroSSL/Let's Encrypt.

8B. infra/docker-compose.yml

version: '3.9'

services:

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"
    volumes:
      - ./infra/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    environment:
      - APP_DOMAIN=${APP_DOMAIN}
      - ACME_EMAIL=${ACME_EMAIL}
    networks:
      - proxy-net
    depends_on:
      - app
      - api

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_SUPERUSER}
      POSTGRES_PASSWORD: ${POSTGRES_SUPERUSER_PASSWORD}
      POSTGRES_DB: platform_db
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - backend-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_SUPERUSER} -d platform_db"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redis_data:/data
    networks:
      - backend-net
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  app:
    build:
      context: .
      dockerfile: infra/Dockerfile.app
    restart: unless-stopped
    environment:
      - NEXT_PUBLIC_APP_DOMAIN=${APP_DOMAIN}
      - NEXT_PUBLIC_DEV_TENANT_SLUG=${DEV_TENANT_SLUG:-}
      - API_URL=http://api:4000
    networks:
      - proxy-net
    depends_on:
      - api

  api:
    build:
      context: .
      dockerfile: infra/Dockerfile.api
    restart: unless-stopped
    environment:
      - MASTER_DATABASE_URL=${MASTER_DATABASE_URL}
      - JWT_SECRET=${JWT_SECRET}
      - PLATFORM_JWT_SECRET=${PLATFORM_JWT_SECRET}
      - PLATFORM_ADMIN_EMAIL=${PLATFORM_ADMIN_EMAIL}
      - PLATFORM_ADMIN_PASSWORD=${PLATFORM_ADMIN_PASSWORD}
      - REDIS_URL=redis://:${REDIS_PASSWORD}@redis:6379
      - PROVISIONING_URL=http://provisioning:5001
      - PROVISIONING_SECRET=${PROVISIONING_SECRET}
      - RESEND_API_KEY=${RESEND_API_KEY}
      - APP_DOMAIN=${APP_DOMAIN}
    volumes:
      - tenant_secrets:/run/secrets/tenants:ro
      - uploads_data:/data/uploads
    networks:
      - proxy-net
      - backend-net
      - provision-net
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  provisioning:
    build:
      context: .
      dockerfile: provisioning/Dockerfile
    restart: unless-stopped
    environment:
      - MASTER_DATABASE_URL=${MASTER_DATABASE_URL}
      - POSTGRES_HOST=postgres
      - POSTGRES_PORT=5432
      - POSTGRES_SUPERUSER=${POSTGRES_SUPERUSER}
      - POSTGRES_SUPERUSER_PASSWORD=${POSTGRES_SUPERUSER_PASSWORD}
      - PROVISIONING_SECRET=${PROVISIONING_SECRET}
    volumes:
      - tenant_secrets:/run/secrets/tenants:rw
    networks:
      - backend-net
      - provision-net
    depends_on:
      postgres:
        condition: service_healthy

  backup:
    build:
      context: .
      dockerfile: infra/Dockerfile.backup
    restart: unless-stopped
    environment:
      - PGHOST=postgres
      - PGUSER=${POSTGRES_SUPERUSER}
      - PGPASSWORD=${POSTGRES_SUPERUSER_PASSWORD}
      - BACKUP_S3_BUCKET=${BACKUP_S3_BUCKET:-}
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID:-}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY:-}
    networks:
      - backend-net
    depends_on:
      postgres:
        condition: service_healthy

networks:
  proxy-net:
    driver: bridge
  backend-net:
    driver: bridge
  provision-net:
    driver: bridge

volumes:
  postgres_data:
  redis_data:
  caddy_data:
  caddy_config:
  tenant_secrets:
  uploads_data:

8C. infra/Dockerfile.app  (Next.js — multi-stage)

FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate --schema=prisma/master/schema.prisma
RUN npx prisma generate --schema=prisma/tenant/schema.prisma
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 nodejs && adduser -S nextjs -u 1001
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s \
  CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["node", "server.js"]

8D. infra/Dockerfile.api  (Express — multi-stage)

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate --schema=prisma/master/schema.prisma
RUN npx prisma generate --schema=prisma/tenant/schema.prisma
RUN npm run build:server

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 nodejs && adduser -S apiuser -u 1001
COPY --from=builder /app/dist/server ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
COPY --from=builder /app/prisma ./prisma
USER apiuser
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s \
  CMD wget -qO- http://localhost:4000/api/public/health || exit 1
CMD ["node", "dist/app.js"]

8E. provisioning/Dockerfile

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate --schema=prisma/master/schema.prisma
RUN npm run build:provisioning

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 nodejs && adduser -S provuser -u 1001
COPY --from=builder /app/dist/provisioning ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
COPY --from=builder /app/prisma ./prisma
USER provuser
EXPOSE 5001
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s \
  CMD wget -qO- http://localhost:5001/health || exit 1
CMD ["node", "dist/index.js"]

8F. infra/Dockerfile.backup

FROM alpine:3.19
RUN apk add --no-cache postgresql16-client aws-cli dcron bash
COPY scripts/backup.sh /backup.sh
RUN chmod +x /backup.sh
RUN echo "0 2 * * * /backup.sh >> /var/log/backup.log 2>&1" | crontab -
CMD ["crond", "-f", "-l", "2"]

8G. scripts/backup.sh

#!/bin/bash
set -e
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/tmp/backups/${DATE}"
mkdir -p "${BACKUP_DIR}"

echo "Starting backup: ${DATE}"

# Get all databases (platform + all tenant_* databases)
DATABASES=$(psql -h "${PGHOST}" -U "${PGUSER}" -t -c \
  "SELECT datname FROM pg_database
   WHERE datname = 'platform_db' OR datname LIKE 'tenant_%'
   AND datistemplate = false;")

for DB in ${DATABASES}; do
  echo "Dumping: ${DB}"
  pg_dump -h "${PGHOST}" -U "${PGUSER}" "${DB}" \
    | gzip > "${BACKUP_DIR}/${DB}.sql.gz"
done

# Upload to S3 if configured
if [ -n "${BACKUP_S3_BUCKET}" ]; then
  aws s3 sync "${BACKUP_DIR}" \
    "s3://${BACKUP_S3_BUCKET}/backups/${DATE}/" \
    --storage-class STANDARD_IA
  echo "Uploaded to S3: ${BACKUP_S3_BUCKET}/backups/${DATE}/"
fi

# Cleanup local
rm -rf "${BACKUP_DIR}"
echo "Backup complete: ${DATE}"

8H. .env.example

# Domain
APP_DOMAIN=worksyncpro.com
ACME_EMAIL=your@email.com

# Postgres superuser (used by provisioning to create tenant DBs)
POSTGRES_SUPERUSER=wsp_admin
POSTGRES_SUPERUSER_PASSWORD=change_me_strong_password

# Master DB (platform data only)
MASTER_DATABASE_URL=postgresql://wsp_admin:change_me@postgres:5432/platform_db

# Auth secrets — must be different from each other
JWT_SECRET=generate_with_openssl_rand_hex_64
PLATFORM_JWT_SECRET=generate_with_openssl_rand_hex_64_different

# Internal secret between api and provisioning containers
PROVISIONING_SECRET=generate_with_openssl_rand_hex_32

# Redis
REDIS_PASSWORD=generate_with_openssl_rand_hex_32

# Platform admin bootstrap (first login)
PLATFORM_ADMIN_EMAIL=admin@worksyncpro.com
PLATFORM_ADMIN_PASSWORD=change_me_on_first_login

# Email (Resend)
RESEND_API_KEY=re_your_key_here

# Backups (optional — leave blank to skip S3 upload)
BACKUP_S3_BUCKET=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=

# Local dev only
DEV_TENANT_SLUG=testco

════════════════════════════════════════════
PHASE 9 — CI/CD
════════════════════════════════════════════

.github/workflows/deploy.yml

name: Deploy WorkSyncPro

on:
  push:
    branches: [main]

jobs:

  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npx prisma generate --schema=prisma/master/schema.prisma
      - run: npx prisma generate --schema=prisma/tenant/schema.prisma
      - run: npx tsc --noEmit

  build-and-push:
    needs: typecheck
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4
      - name: Login to GHCR
        uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Build and push app
        uses: docker/build-push-action@v5
        with:
          context: .
          file: infra/Dockerfile.app
          push: true
          tags: |
            ghcr.io/${{ github.repository }}/app:latest
            ghcr.io/${{ github.repository }}/app:${{ github.sha }}
      - name: Build and push api
        uses: docker/build-push-action@v5
        with:
          context: .
          file: infra/Dockerfile.api
          push: true
          tags: |
            ghcr.io/${{ github.repository }}/api:latest
            ghcr.io/${{ github.repository }}/api:${{ github.sha }}
      - name: Build and push provisioning
        uses: docker/build-push-action@v5
        with:
          context: .
          file: provisioning/Dockerfile
          push: true
          tags: |
            ghcr.io/${{ github.repository }}/provisioning:latest
            ghcr.io/${{ github.repository }}/provisioning:${{ github.sha }}

  deploy:
    needs: build-and-push
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to VPS
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.SSH_HOST }}
          username: ${{ secrets.SSH_USER }}
          key: ${{ secrets.SSH_PRIVATE_KEY }}
          script: |
            cd /opt/worksyncpro
            git pull origin main
            docker compose pull app api provisioning
            docker compose up -d --no-deps app api provisioning
            docker compose run --rm api npm run migrate:master
            docker system prune -f
            echo "Deploy complete: $(date)"
      - name: Health check
        run: |
          sleep 15
          curl -f https://${{ secrets.APP_DOMAIN }}/api/public/health \
            || (echo "Health check failed" && exit 1)

Required GitHub Secrets:
  SSH_HOST, SSH_USER, SSH_PRIVATE_KEY, APP_DOMAIN

All .env values must be set on the VPS manually at /opt/worksyncpro/.env

════════════════════════════════════════════
PHASE 10 — DOCUMENTATION
════════════════════════════════════════════

CLAUDE.md — rules for all future development on this codebase:

  ARCHITECTURE RULES:
  - Never add companyId to prisma/tenant/schema.prisma
  - Every tenant-api route must use the middleware stack:
    authenticateTenantJwt → resolveTenant → attachTenantDb
  - All tenant Prisma queries must use req.db — never import PrismaClient directly
  - New plan-gated features must use requireFeature('feature_name')
  - Never expose dbName, dbUser, secretsPath in any HTTP response
  - Provisioning service is the ONLY writer of /run/secrets/tenants/*.env
  - api container mounts that volume read-only

  MIGRATION RULES (repeat of the non-negotiable rule above):
  - Every schema change = two migration files
    prisma/master/migrations/ AND prisma/tenant/migrations/
  - After any tenant schema change: run npm run migrate:tenants before deploy
  - New tenant databases automatically get latest migrations via provisioning

  LOCAL DEVELOPMENT:
  - Set DEV_TENANT_SLUG=testco in .env
  - Access tenant app at localhost:3000?tenant=testco
  - Access admin at localhost:3000/admin (or set host header)
  - First time setup: docker compose up → npm run migrate:master
    → npm run seed:plans → create test tenant via admin UI

README.md:

  Prerequisites:
    VPS with Ubuntu 24, Docker, Docker Compose v2
    Domain with wildcard DNS: *.worksyncpro.com → VPS IP
    Ports 80 and 443 open

  First deploy:
    1. SSH into VPS
    2. git clone repo to /opt/worksyncpro
    3. cp .env.example .env && nano .env  (fill all values)
    4. docker compose up -d
    5. docker compose run --rm api npm run migrate:master
    6. docker compose run --rm api npm run seed:plans
    7. Visit admin.worksyncpro.com/login
       Login with PLATFORM_ADMIN_EMAIL + PLATFORM_ADMIN_PASSWORD
    8. Create first tenant from admin dashboard
    9. Visit {slug}.worksyncpro.com — login with tenant admin credentials

  Creating a tenant:
    Go to admin.worksyncpro.com → Tenants → New Tenant
    Fill: name, slug, plan, features, admin email + password
    Provisioning takes ~20 seconds
    Tenant is immediately accessible at {slug}.worksyncpro.com

  Adding a feature flag:
    1. Add feature key to Plan.features arrays in seed-plans.ts
    2. Add requireFeature('new_feature') to relevant routes in server/routes/tenant.ts
    3. Add toggle to admin tenant detail page
    4. Re-run: npm run seed:plans (updates Plan table)

  Running migrations:
    Master DB:   npm run migrate:master
    All tenants: npm run migrate:tenants
    Both:        npm run migrate:all

  Restoring a tenant DB from backup:
    aws s3 cp s3://bucket/backups/{date}/tenant_{slug}.sql.gz .
    gunzip tenant_{slug}.sql.gz
    psql -h localhost -U {slug}_user -d tenant_{slug} < tenant_{slug}.sql

════════════════════════════════════════════
EXECUTION RULES
════════════════════════════════════════════

1.  Read the entire codebase before starting Phase 1.
2.  Complete each phase fully before moving to the next.
3.  After each phase: list every file created or modified.
4.  Run tsc --noEmit after Phase 4, 6, and 7.
5.  Run docker compose config after Phase 8 to validate compose file.
6.  MIGRATION RULE: every schema change = two migration files.
    Never skip the tenant migration. Never skip the master migration.
7.  Never expose postgres superuser credentials outside backend-net.
8.  Never expose tenant DB credentials in any HTTP response.
9.  Provisioning rollback must be bulletproof — test it.
10. If you hit any ambiguity not covered above: STOP and ask.
11. After Phase 10: produce a final manual checklist:
    DNS setup, VPS setup, .env values to fill, first deploy
    commands, how to create first platform admin, how to
    create first tenant, how to verify everything is working.

MIGRATION RULE (non-negotiable):
Every schema change must produce TWO migration artifacts:

1. packages/prisma-master/migrations/{timestamp}_{name}/
   - migration.sql  (raw SQL for the master/platform DB)
   - Run via: npx prisma migrate dev inside prisma-master package

2. packages/prisma-tenant/migrations/{timestamp}_{name}/
   - migration.sql  (raw SQL applied to EVERY tenant DB)
   - Run via: a migration runner script that loops all active tenants
     from master DB and runs prisma migrate deploy against each tenant DB

Also create/maintain:
scripts/migrate-all-tenants.ts
  - Reads all tenants from master DB where isActive = true
  - For each tenant: reads DATABASE_URL from /run/secrets/tenants/{slug}.env
  - Runs: DATABASE_URL={url} npx prisma migrate deploy
      --schema=packages/prisma-tenant/schema.prisma
  - Logs success/failure per tenant
  - On failure: continues other tenants, collects errors, reports summary
  - Never stops mid-run — all tenants must be attempted

This script runs:
  - Automatically during provisioning (new tenant gets latest migrations)
  - Manually by developer before any deployment that changes tenant schema
  - In CI/CD pipeline before docker compose up when tenant schema changed
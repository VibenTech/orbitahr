import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { Client as PgClient } from 'pg';
import { PrismaClient } from '@prisma/master-client';
import {
  PrismaClient as TenantPrismaClient,
  type RbacModule,
  type PermissionAction,
  type PermissionScope,
} from '@prisma/tenant-client';
import {
  buildSystemRoles,
  SUPER_ADMIN_ROLE_NAME,
  seedCurrencies,
  COUNTRY_SEED,
  CITY_SEED,
  type SeedRole,
} from '@orbitahr/shared-types';
import bcrypt from 'bcryptjs';
import { buildTenantDatabaseUrl } from './databaseUrl';

const masterPrisma = new PrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});

// ─── Utilities ───────────────────────────────────────────

function generateSecurePassword(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  // Rejection-sampling: discard bytes that fall in the modulo-biased tail so that
  // every character in chars has an exactly equal probability of being selected.
  // The unbiased ceiling is floor(256 / chars.length) * chars.length.
  const unbiasedCeiling = Math.floor(256 / chars.length) * chars.length;
  const result: string[] = [];
  while (result.length < length) {
    const bytes = require('crypto').randomBytes(length * 2) as Buffer;
    for (const b of bytes) {
      if (b >= unbiasedCeiling) continue; // reject biased byte
      result.push(chars[b % chars.length]);
      if (result.length === length) break;
    }
  }
  return result.join('');
}

function validateSlug(slug: string): void {
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) {
    throw new Error('Slug must be 3-30 chars, lowercase alphanumeric and hyphens only');
  }
}

async function pgSuperuserConnect(): Promise<PgClient> {
  const client = new PgClient({
    host: process.env['TENANT_DB_HOST'] ?? 'tenant-db',
    port: parseInt(process.env['TENANT_DB_PORT'] ?? '5432'),
    user: process.env['TENANT_DB_USER'],
    password: process.env['TENANT_DB_PASSWORD'],
    database: 'postgres',
  });
  await client.connect();
  return client;
}

// ─── Provision ───────────────────────────────────────────

export interface ProvisionInput {
  slug: string;
  name: string;
  adminEmail: string;
  adminPassword: string;
  plan: 'FREE' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';
  features: string[];
}

export interface ProvisionResult {
  success: boolean;
  tenantId?: string;
  subdomain?: string;
  adminEmail?: string;
  error?: string;
}

export async function provisionTenant(input: ProvisionInput): Promise<ProvisionResult> {
  const { slug, name, adminEmail, adminPassword, plan, features } = input;

  if (!adminPassword || typeof adminPassword !== 'string' || adminPassword.length < 8) {
    return { success: false, error: 'Admin password must be at least 8 characters long' };
  }

  const dbName = `tenant_${slug}`;
  const dbUser = `${slug}_user`;
  const secretsDir = process.env['SECRETS_DIR'] ?? '/run/secrets/tenants';
  const secretsPath = path.join(secretsDir, `${slug}.env`);
  const dbPassword = generateSecurePassword(32);
  const databaseUrl = buildTenantDatabaseUrl(dbUser, dbPassword, dbName);

  let pgClient: PgClient | null = null;
  let tenantCreated = false;
  let userCreated = false;
  let databaseCreated = false;
  let secretsCreated = false;

  try {
    // ── STEP 1: Validate ──────────────────────────────────
    validateSlug(slug);

    const existing = await masterPrisma.tenant.findUnique({ where: { slug } });
    if (existing) throw new Error(`Slug already exists: ${slug}`);

    // Check no existing DB
    pgClient = await pgSuperuserConnect();
    const dbCheck = await pgClient.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbName],
    );
    if ((dbCheck.rowCount ?? 0) > 0) throw new Error(`Database already exists: ${dbName}`);

    // ── STEP 2: Create Postgres DB and user ──────────────
    // Use dollar-quoting to safely embed the password without SQL injection risk,
    // regardless of what special characters the generated password contains.
    await pgClient.query(`CREATE USER "${dbUser}" WITH PASSWORD $password$${dbPassword}$password$`);
    userCreated = true;
    await pgClient.query(`CREATE DATABASE "${dbName}" OWNER "${dbUser}"`);
    databaseCreated = true;
    await pgClient.query(`GRANT ALL PRIVILEGES ON DATABASE "${dbName}" TO "${dbUser}"`);
    await pgClient.end();
    pgClient = null;

    // ── STEP 3: Write secrets file ────────────────────────
    fs.mkdirSync(secretsDir, { recursive: true });
    const secretsContent = [
      `DATABASE_URL=${databaseUrl}`,
      `TENANT_SLUG=${slug}`,
      `TENANT_NAME=${name}`,
    ].join('\n') + '\n';
    const secretsFd = fs.openSync(secretsPath, 'wx', 0o600);
    secretsCreated = true;
    try {
      fs.writeFileSync(secretsFd, secretsContent);
    } finally {
      fs.closeSync(secretsFd);
    }

    // ── STEP 4: Run Prisma migrations ────────────────────
    const schemaPath =
      process.env['PRISMA_TENANT_SCHEMA_PATH'] ??
      '/app/packages/prisma-tenant/schema.prisma';
    try {
      const prismaBin = fs.existsSync('/workspace/node_modules/.bin/prisma')
        ? '/workspace/node_modules/.bin/prisma'
        : 'bunx prisma';
      execSync(`${prismaBin} migrate deploy --schema=${schemaPath}`, {
        env: { ...process.env, DATABASE_URL: databaseUrl },
        stdio: 'pipe',
      });
    } catch (migErr) {
      throw new Error(`Prisma migration failed: ${(migErr as Error).message}`);
    }

    // ── STEP 5: Seed default data ─────────────────────────
    const tenantPrisma = new TenantPrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
    try {
      await seedTenant(tenantPrisma, { slug, name, plan, adminEmail, adminPassword });
    } finally {
      await tenantPrisma.$disconnect();
    }

    // ── STEP 6: Register in master DB ────────────────────
    const trialEndsAt =
      plan === 'FREE' ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) : null;

    const tenant = await masterPrisma.tenant.create({
      data: {
        slug,
        name,
        subdomain: `${slug}.orbitahr.app`,
        plan,
        features,
        dbName,
        dbUser,
        secretsPath,
        adminEmail,
        isActive: true,
        trialEndsAt,
      },
    });
    tenantCreated = true;

    // ── STEP 7: Return success ────────────────────────────
    return {
      success: true,
      tenantId: tenant.id,
      subdomain: tenant.subdomain ?? undefined,
      adminEmail: tenant.adminEmail ?? undefined,
    };
  } catch (err) {
    // ── ROLLBACK ─────────────────────────────────────────
    // Order: drop DB (stops connections) → drop user → delete secrets file → delete master record.
    // The master record is removed last so the registry stays consistent until all resources are gone.
    console.error('[provision] Error — rolling back:', err);

    if (pgClient) await pgClient.end().catch(() => null);

    try {
      const rollbackClient = userCreated || databaseCreated
        ? await pgSuperuserConnect().catch(() => null)
        : null;
      if (rollbackClient) {
        if (databaseCreated) {
          await rollbackClient
            .query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`, [dbName])
            .catch(() => null);
          await rollbackClient.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => null);
        }
        if (userCreated) {
          await rollbackClient.query(`REASSIGN OWNED BY "${dbUser}" TO CURRENT_USER`).catch(() => null);
          await rollbackClient.query(`DROP OWNED BY "${dbUser}"`).catch(() => null);
          await rollbackClient.query(`DROP USER IF EXISTS "${dbUser}"`).catch(() => null);
        }
        await rollbackClient.end().catch(() => null);
      }
    } catch (rollbackErr) {
      console.error('[provision] Rollback DB/user error:', rollbackErr);
    }

    try {
      if (secretsCreated && fs.existsSync(secretsPath)) {
        fs.unlinkSync(secretsPath);
      }
    } catch (rollbackErr) {
      console.error('[provision] Rollback secrets file error:', rollbackErr);
    }

    try {
      if (tenantCreated) {
        await masterPrisma.tenant.delete({ where: { slug } }).catch(() => null);
      }
    } catch (rollbackErr) {
      console.error('[provision] Rollback master record error:', rollbackErr);
    }

    // pgClient already closed above

    return {
      success: false,
      error: (err as Error).message,
    };
  }
}

// ─── Seed ────────────────────────────────────────────────

interface SeedTenantInput {
  slug: string;
  name: string;
  plan: ProvisionInput['plan'];
  adminEmail: string;
  adminPassword: string;
}

// Catalog → schema enum mapping (same rules as tenant-api utils/seed.ts):
// the shared RBAC catalog uses lowercase/kebab-case ids, the Prisma enums
// use UPPERCASE/underscored values.
function toAction(action: string): PermissionAction {
  return action.toUpperCase() as PermissionAction;
}

function toModule(module: string): RbacModule {
  return module.replace(/-/g, '_') as RbacModule;
}

function toScope(scope: string): PermissionScope {
  if (scope === 'own') return 'OWN';
  if (scope === 'team') return 'TEAM';
  // Only the Super Admin role is seeded here — org-wide grants are ALL.
  return 'ALL';
}

function toFieldMode(
  mode: SeedRole['permissions'][number]['fieldMode'],
): 'ALL' | 'INCLUDE' | 'EXCLUDE' {
  if (mode === 'include') return 'INCLUDE';
  if (mode === 'exclude') return 'EXCLUDE';
  return 'ALL';
}

async function seedTenant(
  prisma: TenantPrismaClient,
  input: SeedTenantInput,
): Promise<void> {
  const { slug, name, plan, adminEmail, adminPassword } = input;
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  // TenantConfig — the singleton configuration row (id = 1)
  const planMap: Record<ProvisionInput['plan'], string> = {
    FREE: 'free',
    STARTER: 'business',
    GROWTH: 'business',
    ENTERPRISE: 'enterprise',
  };
  await prisma.tenantConfig.create({
    data: { id: 1, name, slug, plan: planMap[plan] ?? 'business' },
  });

  // Default workspace — the scoping hub for all HR data
  const workspace = await prisma.workspace.create({
    data: { name: 'Main Workspace', slug: 'main', isDefault: true },
  });

  // Super Admin role only, with the full permission grant. No other
  // system roles are seeded — the owner creates their own roles from
  // Settings → Roles & Permissions.
  const superAdminDef = buildSystemRoles().find(
    (r) => r.name === SUPER_ADMIN_ROLE_NAME,
  );
  if (!superAdminDef) throw new Error('Super Admin role definition missing');

  const superAdminRole = await prisma.role.create({
    data: {
      name: superAdminDef.name,
      kind: 'ORGANIZATION',
      description: superAdminDef.description,
      color: superAdminDef.color,
      isSystem: true,
    },
  });
  await prisma.permission.createMany({
    data: superAdminDef.permissions.map((p) => ({
      roleId: superAdminRole.id,
      module: toModule(p.module),
      action: toAction(p.action),
      scope: toScope(p.scope),
      fieldMode: toFieldMode(p.fieldMode),
      fieldList: p.fieldList ?? [],
    })),
  });

  // Owner login + workspace membership + org-wide Super Admin grant
  // (workspaceId null = applies across all workspaces). The linked Employee
  // makes self-service attendance and other employee-scoped features work from
  // the first login. Values that provisioning cannot honestly infer remain
  // explicit bootstrap placeholders for the owner to update in their profile.
  const adminUser = await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash,
      name: 'Workspace Owner',
      status: 'ACTIVE',
    },
  });
  const ownerMembership = await prisma.workspaceMembership.create({
    data: {
      userId: adminUser.id,
      workspaceId: workspace.id,
      status: 'ACTIVE',
      isDefault: true,
    },
  });
  const ownerDepartment = await prisma.department.create({
    data: {
      workspaceId: workspace.id,
      name: 'Workspace Owners',
      description: 'Bootstrap department for the workspace owner',
    },
  });
  const ownerEmployee = await prisma.employee.create({
    data: {
      workspaceId: workspace.id,
      userId: adminUser.id,
      membershipId: ownerMembership.id,
      employeeNumber: 'OWNER-001',
      firstName: 'Workspace',
      lastName: 'Owner',
      email: adminEmail,
      phone: 'Not provided',
      departmentId: ownerDepartment.id,
      jobTitle: 'Workspace Owner',
      employmentType: 'FULL_TIME',
      status: 'ACTIVE',
      workingHours: 40,
      location: 'Not provided',
      startDate: new Date(),
      salary: null,
    },
  });
  await prisma.employeeAssignment.create({
    data: {
      employeeId: ownerEmployee.id,
      departmentId: ownerDepartment.id,
      jobTitle: 'Workspace Owner',
      employmentType: 'FULL_TIME',
      effectiveFrom: new Date(),
      reason: 'Workspace provisioning',
    },
  });
  await prisma.roleAssignment.create({
    data: { userId: adminUser.id, roleId: superAdminRole.id },
  });

  // Reference data from the shared seed catalog (@orbitahr/shared-types):
  // currencies (USD base), countries and cities.
  await seedCurrencies(prisma);

  const countryIdByCode = new Map<string, string>();
  for (const c of COUNTRY_SEED) {
    const country = await prisma.country.upsert({
      where: { code: c.code },
      update: { name: c.name, phoneCode: c.phoneCode },
      create: { code: c.code, name: c.name, phoneCode: c.phoneCode },
    });
    countryIdByCode.set(c.code, country.id);
  }
  for (const c of CITY_SEED) {
    const countryId = countryIdByCode.get(c.countryCode);
    if (!countryId) continue;
    await prisma.city.upsert({
      where: { countryId_name: { countryId, name: c.name } },
      update: {},
      create: { name: c.name, countryId },
    });
  }
}

// ─── Deprovision ─────────────────────────────────────────

export interface DeprovisionInput {
  slug: string;
}

export interface DeprovisionResult {
  success: boolean;
  error?: string;
}

export async function deprovisionTenant(
  input: DeprovisionInput,
): Promise<DeprovisionResult> {
  const { slug } = input;

  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { slug } });
    if (!tenant) throw new Error(`Tenant not found: ${slug}`);
    if (tenant.deletedAt) throw new Error(`Tenant already deleted: ${slug}`);

    const dbName = tenant.dbName ?? `tenant_${slug}`;
    const dbUser = tenant.dbUser ?? `${slug}_user`;
    const secretsPath = tenant.secretsPath;

    // 1. Drop DB and user
    const pgClient = await pgSuperuserConnect();
    try {
      await pgClient.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1`,
        [dbName],
      );
      await pgClient.query(`DROP DATABASE IF EXISTS "${dbName}"`);
      await pgClient.query(`REASSIGN OWNED BY "${dbUser}" TO CURRENT_USER`).catch(() => null);
      await pgClient.query(`DROP OWNED BY "${dbUser}"`).catch(() => null);
      await pgClient.query(`DROP USER IF EXISTS "${dbUser}"`);
    } finally {
      await pgClient.end();
    }

    // 2. Delete secrets file
    if (secretsPath && fs.existsSync(secretsPath)) {
      fs.unlinkSync(secretsPath);
    }

    // 3. Soft-delete in master DB — clear infra fields to free unique constraints
    await masterPrisma.tenant.update({
      where: { slug },
      data: {
        isActive: false,
        deletedAt: new Date(),
        subdomain: null,
        dbName: null,
        dbUser: null,
        secretsPath: null,
        customDomain: null,
      },
    });

    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

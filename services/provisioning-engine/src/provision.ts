import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { Client as PgClient } from 'pg';
import { PrismaClient } from '@prisma/master-client';
import { PrismaClient as TenantPrismaClient, type RbacModule } from '@prisma/tenant-client';
import { buildSystemRoles, SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import bcrypt from 'bcryptjs';

const masterPrisma = new PrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});

// Canonical currency list seeded into every new tenant DB.
// Keep in sync with services/tenant-api/src/utils/currencies.ts and the
// `add_currency_table_and_user_fk` Prisma migration (the authoritative seed).
const DEFAULT_CURRENCY_CODE = 'USD';
const CURRENCY_SEED: Array<{ code: string; name: string; symbol: string }> = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: '﷼' },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'د.ك' },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: '.د.ب' },
  { code: 'OMR', name: 'Omani Rial', symbol: '﷼' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
];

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

  const dbName = `tenant_${slug}`;
  const dbUser = `${slug}_user`;
  const secretsDir = process.env['SECRETS_DIR'] ?? '/run/secrets/tenants';
  const secretsPath = path.join(secretsDir, `${slug}.env`);
  const dbPassword = generateSecurePassword(32);
  const databaseUrl = `postgresql://${dbUser}:${encodeURIComponent(dbPassword)}@${process.env['TENANT_DB_HOST'] ?? 'tenant-db'}:${process.env['TENANT_DB_PORT'] ?? '5432'}/${dbName}`;

  let pgClient: PgClient | null = null;
  let tenantCreated = false;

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
    await pgClient.query(`CREATE DATABASE "${dbName}" OWNER "${dbUser}"`);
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
    fs.writeFileSync(secretsPath, secretsContent, { mode: 0o600 });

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
      const rollbackClient = await pgSuperuserConnect().catch(() => null);
      if (rollbackClient) {
        // Terminate active connections before dropping
        await rollbackClient
          .query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`, [dbName])
          .catch(() => null);
        await rollbackClient
          .query(`DROP DATABASE IF EXISTS "${dbName}"`)
          .catch(() => null);
        await rollbackClient
          .query(`REASSIGN OWNED BY "${dbUser}" TO CURRENT_USER`)
          .catch(() => null);
        await rollbackClient
          .query(`DROP OWNED BY "${dbUser}"`)
          .catch(() => null);
        await rollbackClient
          .query(`DROP USER IF EXISTS "${dbUser}"`)
          .catch(() => null);
        await rollbackClient.end().catch(() => null);
      }
    } catch (rollbackErr) {
      console.error('[provision] Rollback DB/user error:', rollbackErr);
    }

    try {
      if (fs.existsSync(secretsPath)) {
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

async function seedTenant(
  prisma: TenantPrismaClient,
  input: SeedTenantInput,
): Promise<void> {
  const { slug, name, plan, adminEmail, adminPassword } = input;
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  // Organization — exactly one row per tenant DB
  const planMap: Record<ProvisionInput['plan'], string> = {
    FREE: 'free',
    STARTER: 'business',
    GROWTH: 'business',
    ENTERPRISE: 'enterprise',
  };
  const organization = await prisma.organization.create({
    data: { name, slug, plan: planMap[plan] ?? 'business' },
  });

  // System roles + granular permissions (shared catalog)
  const roleIdsByName = new Map<string, string>();
  for (const roleDef of buildSystemRoles()) {
    const role = await prisma.role.create({
      data: {
        organizationId: organization.id,
        name: roleDef.name,
        description: roleDef.description,
        color: roleDef.color,
        isSystem: roleDef.isSystem,
      },
    });
    roleIdsByName.set(roleDef.name, role.id);
    await prisma.permission.createMany({
      data: roleDef.permissions.map((p) => ({
        roleId: role.id,
        // Safe: RBAC_MODULE_IDS (source of roleDef.permissions) matches the
        // RbacModule enum values 1:1.
        module: p.module as RbacModule,
        action: p.action,
        scope: p.scope,
      })),
    });
  }

  // Default departments
  const deptNames = ['Engineering', 'HR', 'Finance', 'Operations'];
  for (const deptName of deptNames) {
    await prisma.department.create({
      data: { organizationId: organization.id, name: deptName },
    });
  }

  // Admin user + Super Admin role assignment
  const superAdminRoleId = roleIdsByName.get(SUPER_ADMIN_ROLE_NAME);
  if (!superAdminRoleId) throw new Error('Super Admin role was not seeded');

  const adminUser = await prisma.user.create({
    data: {
      organizationId: organization.id,
      email: adminEmail,
      passwordHash,
      name: 'Admin User',
      status: 'active',
    },
  });
  await prisma.userRoleAssignment.create({
    data: { userId: adminUser.id, roleId: superAdminRoleId },
  });

  // Employee record for the admin (HR modules key off Employee)
  await prisma.employee.create({
    data: {
      organizationId: organization.id,
      userId: adminUser.id,
      firstName: 'Admin',
      lastName: 'User',
      email: adminEmail,
      departmentName: 'Operations',
      jobTitle: 'Administrator',
      status: 'active',
      startDate: new Date(),
    },
  });

  // Available currencies — USD is the base currency
  for (const currency of CURRENCY_SEED) {
    const isBase = currency.code === DEFAULT_CURRENCY_CODE;
    await prisma.currency.upsert({
      where: {
        organizationId_code: { organizationId: organization.id, code: currency.code },
      },
      update: { name: currency.name, symbol: currency.symbol },
      create: {
        organizationId: organization.id,
        code: currency.code,
        name: currency.name,
        symbol: currency.symbol,
        isBase,
      },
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

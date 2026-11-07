import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { readdirSync } from 'node:fs';

const root = resolve(import.meta.dirname, '..');
const databaseUrl = process.env.E2E_DATABASE_URL
  ?? 'postgresql://postgres:localdb1234@127.0.0.1:55432/orbitahr_tenant_test';
const database = new URL(databaseUrl);
if (!['127.0.0.1', 'localhost'].includes(database.hostname) || !database.pathname.includes('_test') || /tenant_default|_dev\b|prod/i.test(databaseUrl)) {
  throw new Error('Tenant E2E tests require a disposable local database with `_test` in its name; refusing this database.');
}
const masterDatabaseUrl = process.env.E2E_MASTER_DATABASE_URL ?? (() => {
  const url = new URL(databaseUrl);
  url.pathname = '/orbitahr_tenant_e2e_master_test';
  url.search = '';
  return url.toString();
})();
const masterDatabase = new URL(masterDatabaseUrl);
const masterDatabaseName = decodeURIComponent(masterDatabase.pathname.slice(1));
if (!['127.0.0.1', 'localhost'].includes(masterDatabase.hostname) || !masterDatabaseName.endsWith('_test') || /tenant_default|_dev\b|prod/i.test(masterDatabaseUrl)) {
  throw new Error('Tenant E2E tests require a disposable local master database ending in `_test`; refusing this database.');
}

async function ensureMasterE2eDatabase() {
  const { PrismaClient } = await import('../packages/prisma-master/client/index.js');
  const adminUrl = new URL(masterDatabaseUrl);
  adminUrl.pathname = '/postgres';
  const admin = new PrismaClient({ datasources: { db: { url: adminUrl.toString() } } });
  try {
    const databases = await admin.$queryRaw`SELECT 1 FROM pg_database WHERE datname = ${masterDatabaseName}`;
    if (!databases.length) await admin.$executeRawUnsafe(`CREATE DATABASE "${masterDatabaseName}"`);
  } finally {
    await admin.$disconnect();
  }

}

async function seedMasterE2eDatabase() {
  const { PrismaClient } = await import('../packages/prisma-master/client/index.js');
  const master = new PrismaClient({ datasources: { db: { url: masterDatabaseUrl } } });
  try {
    const tenant = await master.tenant.upsert({
      where: { slug: 'e2e' },
      create: { slug: 'e2e', name: 'E2E Test Workspace', adminEmail: 'e2e@example.test', plan: 'STARTER', maxUsers: 100 },
      update: {},
      select: { id: true },
    });
    await master.tenantStoragePolicy.upsert({
      where: { plan: 'STARTER' },
      create: { plan: 'STARTER', limitBytes: 1024n ** 3n },
      update: { limitBytes: 1024n ** 3n },
    });
    await master.tenantStorageUsage.upsert({
      where: { tenantId: tenant.id },
      create: { tenantId: tenant.id },
      update: { reservedBytes: 0n, overrideLimitBytes: null, reconciledAt: null },
    });
  } finally {
    await master.$disconnect();
  }
}

function run(command, args, options = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit', ...options });
    child.once('error', rejectRun);
    child.once('close', (code, signal) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(`${command} ${args.join(' ')} exited with ${signal ?? code}`));
    });
  });
}

const env = { ...process.env, E2E_DATABASE_URL: databaseUrl, DATABASE_URL: databaseUrl, MASTER_DATABASE_URL: masterDatabaseUrl };
console.log('[tenant-e2e] Preparing an isolated master DB for storage-plan fixtures...');
await ensureMasterE2eDatabase();
const masterMigration = spawnSync('bunx', ['prisma@6.19.3', 'migrate', 'deploy', '--schema=packages/prisma-master/schema.prisma'], {
  cwd: root, stdio: 'inherit', env,
});
if (masterMigration.error) throw masterMigration.error;
if (masterMigration.status !== 0) throw new Error('Tenant E2E master DB migrations failed.');
await seedMasterE2eDatabase();
console.log('[tenant-e2e] Applying migrations to the disposable tenant test database...');
const migration = spawnSync('bunx', ['prisma@6.19.3', 'migrate', 'deploy', '--schema=packages/prisma-tenant/schema.prisma'], {
  cwd: root, stdio: 'inherit', env,
});
if (migration.error) throw migration.error;
if (migration.status !== 0) throw new Error('Tenant E2E database migrations failed.');

// Every suite in tests/e2e/modules, discovered so a new file is never left out
// (a hard-coded list silently skipped new suites and broke on deleted ones).
// The gate sweep runs last: it is the slowest and touches every route.
const modulesDir = resolve(root, 'services/tenant-api/tests/e2e/modules');
const files = readdirSync(modulesDir)
  .filter((f) => f.endsWith('.e2e.test.ts'))
  .sort((a, b) => (a === 'gates.e2e.test.ts') - (b === 'gates.e2e.test.ts') || a.localeCompare(b))
  .map((f) => `services/tenant-api/tests/e2e/modules/${f}`);
for (const file of files) {
  console.log(`[tenant-e2e] ${file}`);
  await run('bun', ['test', ...(file.endsWith('/platform.e2e.test.ts') ? ['--timeout=15000'] : []), file], { env });
}

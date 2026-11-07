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

const env = { ...process.env, E2E_DATABASE_URL: databaseUrl, DATABASE_URL: databaseUrl };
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
  await run('bun', ['test', file], { env });
}

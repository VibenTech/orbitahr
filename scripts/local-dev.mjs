import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const envPath = resolve(root, '.env');
const services = [
  ['admin web', 'apps/admin-web'],
  ['tenant web', 'apps/tenant-web'],
  ['platform API', 'services/platform-api'],
  ['tenant API', 'services/tenant-api'],
  ['provisioning engine', 'services/provisioning-engine'],
];

function run(command, args, options = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: 'inherit',
      ...options,
    });

    child.once('error', rejectRun);
    child.once('close', (code, signal) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(`${command} ${args.join(' ')} exited with ${signal ?? code}`));
    });
  });
}

function requireEnv(name) {
  if (!process.env[name]?.trim()) {
    throw new Error(`Set ${name} in the root .env file before starting local development.`);
  }
}

function capture(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || `${command} ${args.join(' ')} failed`);
  }
  return result.stdout.trim();
}

function databaseNameFromUrl(variable) {
  const value = new URL(process.env[variable]);
  if (!['localhost', '127.0.0.1'].includes(value.hostname)) {
    throw new Error(`${variable} must connect to localdb through localhost or 127.0.0.1.`);
  }
  if (value.port && value.port !== (process.env.LOCALDB_PORT || '5432')) {
    throw new Error(`${variable} must use the localdb port ${process.env.LOCALDB_PORT || '5432'}.`);
  }
  const name = decodeURIComponent(value.pathname.slice(1));
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(`${variable} must include a simple database name in its URL.`);
  }
  return name;
}

function ensureLocalDatabase(name) {
  const container = process.env.LOCALDB_CONTAINER || 'localdb';
  const user = process.env.LOCALDB_ADMIN_USER || 'postgres';
  const adminDatabase = process.env.LOCALDB_ADMIN_DATABASE || 'localdb';
  const sqlName = name.replaceAll('"', '""');
  const exists = capture('docker', [
    'exec', container, 'psql', '-U', user, '-d', adminDatabase, '-tAc',
    `SELECT 1 FROM pg_database WHERE datname = '${sqlName}'`,
  ]);
  if (exists === '1') {
    console.log(`[local] Database ${name} already exists in ${container}.`);
    return;
  }
  capture('docker', ['exec', container, 'createdb', '-U', user, name]);
  console.log(`[local] Created database ${name} in ${container}.`);
}

async function main() {
  if (!existsSync(envPath)) {
    throw new Error('Root .env is missing. Copy .env.example to .env and set local database URLs and secrets.');
  }

  console.log('\n[local] Installing dependencies with Bun...\n');
  await run('bun', ['install']);

  // Load root settings after Bun install, since this runner must also work before
  // dotenv is installed in a fresh checkout.
  const dotenv = await import('dotenv');
  dotenv.config({ path: envPath });

  for (const name of ['MASTER_DATABASE_URL', 'DATABASE_URL', 'PLATFORM_ADMIN_EMAIL', 'PLATFORM_ADMIN_PASSWORD']) {
    requireEnv(name);
  }
  for (const name of ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'PLATFORM_JWT_SECRET']) {
    requireEnv(name);
    if (process.env[name].trim().length < 32) {
      throw new Error(`${name} must contain at least 32 characters.`);
    }
  }
  requireEnv('PROVISIONING_SECRET');
  if (process.env.PROVISIONING_SECRET.trim().length < 32) {
    throw new Error('PROVISIONING_SECRET must contain at least 32 characters.');
  }

  process.env.NODE_ENV = 'development';
  process.env.PROVISIONING_URL ||= 'http://localhost:5005';
  process.env.PLATFORM_API_URL ||= 'http://localhost:4001';
  process.env.TENANT_API_URL ||= 'http://localhost:4002';
  process.env.TENANT_DB_HOST ||= '127.0.0.1';
  process.env.TENANT_DB_PORT ||= process.env.LOCALDB_PORT || '5432';
  process.env.PRISMA_TENANT_SCHEMA_PATH ||= resolve(root, 'packages/prisma-tenant/schema.prisma');
  process.env.SECRETS_DIR ||= resolve(root, '.local/tenant-secrets');
  mkdirSync(process.env.SECRETS_DIR, { recursive: true });

  console.log('\n[local] Preparing app databases in the existing localdb container...\n');
  ensureLocalDatabase(databaseNameFromUrl('MASTER_DATABASE_URL'));
  ensureLocalDatabase(databaseNameFromUrl('DATABASE_URL'));

  console.log('\n[local] Applying master and tenant migrations and seeding both databases...\n');
  await run('bun', ['run', 'db:setup:local']);

  console.log('\n[local] Starting all apps and services on your machine. Press Ctrl+C to stop.\n');
  const children = services.map(([name, cwd]) => {
    const child = spawn('bun', [`--cwd=${resolve(root, cwd)}`, 'run', 'dev'], {
      cwd: root,
      env: process.env,
      stdio: 'inherit',
    });
    child.once('error', (error) => console.error(`[local] ${name} failed to start:`, error));
    return { name, child };
  });

  let stopping = false;
  const stop = (signal = 'SIGTERM') => {
    if (stopping) return;
    stopping = true;
    for (const { child } of children) {
      if (child.exitCode === null && !child.killed) child.kill(signal);
    }
  };

  process.once('SIGINT', () => stop('SIGINT'));
  process.once('SIGTERM', () => stop('SIGTERM'));

  const unexpectedExit = await Promise.race(
    children.map(({ name, child }) => new Promise((resolveExit) => {
      child.once('close', (code, signal) => resolveExit({ name, code, signal }));
    })),
  );

  if (!stopping) {
    console.error(`[local] ${unexpectedExit.name} stopped (${unexpectedExit.signal ?? `exit ${unexpectedExit.code}`}); stopping the other processes.`);
    stop();
  }

  await Promise.all(children.map(({ child }) => new Promise((resolveExit) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolveExit();
    child.once('close', resolveExit);
  })));
  process.exitCode = stopping && unexpectedExit.code === null ? 0 : 1;
}

main().catch((error) => {
  console.error(`\n[local] ${error.message}`);
  process.exitCode = 1;
});

import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const qaDatabaseUrl = readFileSync(resolve(root, '.local/cms-qa/database-url'), 'utf8').trim();
const parsedDatabaseUrl = new URL(qaDatabaseUrl);
if (!['127.0.0.1', 'localhost'].includes(parsedDatabaseUrl.hostname) || !parsedDatabaseUrl.pathname.includes('cms_qa_')) {
  throw new Error('CMS integration tests require the isolated local cms_qa_ database; refusing any other database.');
}

const apiUrl = 'http://127.0.0.1:4101';
const webUrl = 'http://127.0.0.1:3313';
const children = [];
const nextEnvPath = resolve(root, 'apps/admin-web/next-env.d.ts');
const originalNextEnv = readFileSync(nextEnvPath);
let stopping = false;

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

function assertPortAvailable(port) {
  return new Promise((resolveCheck, rejectCheck) => {
    const server = createServer();
    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE') rejectCheck(new Error(`Port ${port} is already in use; stop the existing service before running CMS integration tests.`));
      else rejectCheck(error);
    });
    server.listen(port, '127.0.0.1', () => server.close(resolveCheck));
  });
}

function start(command, args, options = {}) {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit', ...options });
  children.push(child);
  child.once('error', (error) => console.error(`[cms-qa] ${command} failed to start:`, error));
  return child;
}

async function waitFor(url, child, label) {
  const deadline = Date.now() + 90_000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`${label} exited before becoming ready.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
      if (response.status < 500) return;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  throw new Error(`${label} did not become ready${lastError instanceof Error ? `: ${lastError.message}` : ''}`);
}

async function stopChildren() {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  }
  await Promise.all(children.map((child) => new Promise((resolveExit) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolveExit();
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolveExit();
    }, 8_000);
    child.once('close', () => {
      clearTimeout(timer);
      resolveExit();
    });
  })));
  writeFileSync(nextEnvPath, originalNextEnv);
}

process.once('SIGINT', () => { void stopChildren(); });
process.once('SIGTERM', () => { void stopChildren(); });

try {
  await assertPortAvailable(4101);
  await assertPortAvailable(3313);

  console.log('[cms-qa] Applying migrations to the isolated CMS QA database...');
  const migration = spawnSync('bunx', ['prisma@6.19.3', 'migrate', 'deploy', '--schema=packages/prisma-master/schema.prisma'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, MASTER_DATABASE_URL: qaDatabaseUrl },
  });
  if (migration.error) throw migration.error;
  if (migration.status !== 0) throw new Error('CMS QA database migrations failed.');

  console.log('[cms-qa] Starting isolated API and website servers...');
  const api = start('bun', ['scripts/cms-qa-server.ts'], { env: { ...process.env, MASTER_DATABASE_URL: qaDatabaseUrl, CMS_QA_MANUAL_WORKER: '1' } });
  await waitFor(`${apiUrl}/health`, api, 'CMS QA API');
  const web = start('bun', ['scripts/cms-qa-web.ts']);
  await waitFor(webUrl, web, 'CMS QA website');

  console.log('[cms-qa] Running CMS workflow integration tests...');
  await run('bun', ['test', 'services/platform-api/tests/cms-workflow.integration.test.ts']);
} finally {
  await stopChildren();
}

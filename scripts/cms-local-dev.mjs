import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parse } from 'dotenv';

const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ...process.env, ...parse(readFileSync(resolve(root, '.env'))) };
if (!['127.0.0.1', 'localhost'].includes(new URL(env.MASTER_DATABASE_URL || '').hostname)) throw new Error('dev:cms requires a local master database.');
if (!env.CMS_REVALIDATION_SECRET || env.CMS_REVALIDATION_SECRET.length < 32) throw new Error('Set CMS_REVALIDATION_SECRET in root .env to at least 32 random characters.');
env.PLATFORM_API_URL ||= 'http://127.0.0.1:4001';
env.CMS_REVALIDATION_URL ||= 'http://127.0.0.1:3003/api/cms-revalidate';
// Pass parsed environment values instead of Bun --env-file; Next starts Node workers.
const children = [
  spawn('bun', ['src/index.ts'], { cwd: resolve(root, 'services/platform-api'), env: { ...env, PORT: '4001' }, stdio: 'inherit' }),
  spawn('bun', ['./node_modules/next/dist/bin/next', 'dev', '-p', '3003'], { cwd: resolve(root, 'apps/admin-web'), env, stdio: 'inherit' }),
];
let stopping = false;
function stop() { if (stopping) return; stopping = true; for (const child of children) child.kill('SIGTERM'); }
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
for (const child of children) {
  child.on('error', error => { console.error(error.message); process.exitCode = 1; stop(); });
  child.on('exit', code => { if (!stopping) { process.exitCode = code || 1; stop(); } });
}

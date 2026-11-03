import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const session = JSON.parse(readFileSync('.local/cms-qa/session.json', 'utf8'));
const child = spawn('bun', ['./node_modules/next/dist/bin/next', 'dev', '-p', '3313'], { cwd: 'apps/admin-web', stdio: 'inherit', env: { ...process.env, PLATFORM_API_URL: 'http://127.0.0.1:4101', CMS_REVALIDATION_SECRET: session.cacheSecret, CMS_QA_DIST_DIR: '.next-cms-qa' } });
for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () => child.kill(signal));
child.on('exit', code => process.exit(code ?? 0));

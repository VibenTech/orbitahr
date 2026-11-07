/**
 * E2E environment. Imported first by harness.ts, before any app module, so
 * config/server.ts (which reads env at import time) sees these values. dotenv
 * never overrides a variable that is already set, so the repo's .env can't
 * point the suite at the dev database or a real email provider.
 */
export const TEST_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://postgres:localdb1234@127.0.0.1:55432/orbitahr_tenant_test';

if (/tenant_default|_dev\b|prod/i.test(TEST_DATABASE_URL)) {
  throw new Error(`Refusing to run the E2E suite against ${TEST_DATABASE_URL} — point E2E_DATABASE_URL at a disposable test DB`);
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = 'e2e-jwt-secret-at-least-32-characters-long!!';
process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-at-least-32-characters!!';
process.env.JWT_EXPIRES_IN = '2h';
process.env.PLATFORM_JWT_SECRET = 'e2e-platform-secret-at-least-32-characters!';
process.env.INTERNAL_JOB_SECRET = 'e2e-internal-job-secret';
process.env.EMAIL_SETTINGS_ENCRYPTION_KEY = 'e2e-email-settings-key-32-characters-long!';
// No real outbound calls: email is recorded by the harness, push stays unconfigured.
process.env.RESEND_API_KEY = '';
process.env.VAPID_PUBLIC_KEY = '';
process.env.VAPID_PRIVATE_KEY = '';
// The suite makes thousands of requests from one IP / a handful of accounts.
process.env.RATE_LIMIT_MAX_PER_USER = '1000000';
process.env.RATE_LIMIT_MAX_PER_IP = '1000000';
process.env.RATE_LIMIT_SENSITIVE_MAX = '1000000';
process.env.AUTH_RATE_LIMIT_MAX_PER_ACCOUNT = '1000000';
process.env.AUTH_RATE_LIMIT_MAX_PER_IP = '1000000';
process.env.MAX_UPLOAD_FILE_SIZE_BYTES ??= '10485760';
// Uploads go to the local MinIO, into a dedicated bucket so the dev bucket stays
// clean. Only the MINIO_* connection settings are read from the repo-root .env
// (tenant-api's dotenv looks in its own directory, where there is none).
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const rootEnv = resolve(import.meta.dir, '../../../../.env');
if (existsSync(rootEnv)) {
  for (const line of readFileSync(rootEnv, 'utf8').split('\n')) {
    const m = /^(MINIO_[A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && m[2] && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
process.env.MINIO_BUCKET = 'orbitahr-e2e';

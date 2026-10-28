import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from 'pg';
import { PrismaClient } from '@prisma/master-client';

const masterUrl = process.env.REVIEW_PROVISIONING_MASTER_URL;
const postgresUrl = process.env.REVIEW_PROVISIONING_POSTGRES_URL;

describe.skipIf(!masterUrl || !postgresUrl)('provisioning rollback ownership against PostgreSQL', () => {
  let master: PrismaClient;
  let postgres: Client;
  let provisionTenant: typeof import('../src/provision')['provisionTenant'];
  let directory: string;
  const slugs: string[] = [];
  const envKeys = ['MASTER_DATABASE_URL', 'SECRETS_DIR', 'TENANT_DB_HOST', 'TENANT_DB_PORT', 'TENANT_DB_USER', 'TENANT_DB_PASSWORD'] as const;
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

  beforeAll(async () => {
    directory = mkdtempSync(join(tmpdir(), 'orbitahr-provision-test-'));
    process.env.MASTER_DATABASE_URL = masterUrl;
    process.env.SECRETS_DIR = directory;
    const connection = new URL(postgresUrl!);
    process.env.TENANT_DB_HOST = connection.hostname;
    process.env.TENANT_DB_PORT = connection.port;
    process.env.TENANT_DB_USER = decodeURIComponent(connection.username);
    process.env.TENANT_DB_PASSWORD = decodeURIComponent(connection.password);
    master = new PrismaClient({ datasources: { db: { url: masterUrl! } } });
    postgres = new Client({ connectionString: postgresUrl });
    await postgres.connect();
    ({ provisionTenant } = await import('../src/provision'));
  });

  afterAll(async () => {
    for (const slug of slugs) {
      await master.tenant.deleteMany({ where: { slug } });
      await postgres.query(`DROP DATABASE IF EXISTS "tenant_${slug}" WITH (FORCE)`);
      await postgres.query(`DROP ROLE IF EXISTS "${slug}_user"`);
    }
    await master.$disconnect();
    await postgres.end();
    rmSync(directory, { recursive: true, force: true });
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });

  const newSlug = () => {
    const slug = `fix-${crypto.randomUUID().slice(0, 8)}`;
    slugs.push(slug);
    return slug;
  };
  const input = (slug: string) => ({ slug, name: 'Review fixture', adminEmail: 'admin@example.test', adminPassword: 'Test-password-123', plan: 'FREE' as const, features: [] });
  async function resourceExists(sql: string, value: string) {
    return (await postgres.query(sql, [value])).rowCount === 1;
  }

  it('preserves a registered tenant database, role, and secrets after duplicate provisioning', async () => {
    const slug = newSlug();
    await postgres.query(`CREATE ROLE "${slug}_user"`);
    await postgres.query(`CREATE DATABASE "tenant_${slug}" OWNER "${slug}_user"`);
    const file = join(directory, `${slug}.env`);
    writeFileSync(file, 'existing-secret-must-survive');
    await master.tenant.create({ data: { slug, name: 'Existing', adminEmail: 'admin@example.test', dbName: `tenant_${slug}`, dbUser: `${slug}_user`, secretsPath: file } });
    const result = await provisionTenant(input(slug));
    expect(result.success).toBe(false);
    expect(result.error).toContain('Slug already exists');
    expect(await resourceExists('SELECT 1 FROM pg_database WHERE datname=$1', `tenant_${slug}`)).toBe(true);
    expect(await resourceExists('SELECT 1 FROM pg_roles WHERE rolname=$1', `${slug}_user`)).toBe(true);
    expect(readFileSync(file, 'utf8')).toBe('existing-secret-must-survive');
  });

  it('preserves an existing database even when there is no registry record', async () => {
    const slug = newSlug();
    await postgres.query(`CREATE DATABASE "tenant_${slug}"`);
    const result = await provisionTenant(input(slug));
    expect(result.success).toBe(false);
    expect(result.error).toContain('Database already exists');
    expect(await resourceExists('SELECT 1 FROM pg_database WHERE datname=$1', `tenant_${slug}`)).toBe(true);
  });

  it('cleans its own database and role while preserving a pre-existing secrets file', async () => {
    const slug = newSlug();
    const file = join(directory, `${slug}.env`);
    writeFileSync(file, 'pre-existing-file');
    const result = await provisionTenant(input(slug));
    expect(result.success).toBe(false);
    expect(await resourceExists('SELECT 1 FROM pg_database WHERE datname=$1', `tenant_${slug}`)).toBe(false);
    expect(await resourceExists('SELECT 1 FROM pg_roles WHERE rolname=$1', `${slug}_user`)).toBe(false);
    expect(readFileSync(file, 'utf8')).toBe('pre-existing-file');
  });
});

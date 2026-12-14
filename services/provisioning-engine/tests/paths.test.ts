import { describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveSecretsDir, resolveTenantSchemaPath } from '../src/paths';

const root = resolve(import.meta.dir, '../../..');

describe('provisioning paths', () => {
  it('makes a relative secrets folder absolute from the repo root', () => {
    expect(resolveSecretsDir('.local/tenant-secrets')).toBe(resolve(root, '.local/tenant-secrets'));
  });

  it('keeps absolute paths and the production default', () => {
    expect(resolveSecretsDir('/srv/secrets')).toBe('/srv/secrets');
    expect(resolveSecretsDir('')).toBe('/run/secrets/tenants');
    expect(resolveTenantSchemaPath('/workspace/schema.prisma')).toBe('/workspace/schema.prisma');
  });

  it('finds the tenant schema when the setting is empty', () => {
    expect(existsSync(resolveTenantSchemaPath(''))).toBe(true);
  });
});

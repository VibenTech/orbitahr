import { expect, it } from 'bun:test';
import { buildTenantDatabaseUrl } from '../src/databaseUrl';

it('round-trips passwords containing URL delimiters without changing the database destination', () => {
  for (const password of ['abc#def', 'a@b:c/%?d', 'A!@#$%^&*z']) {
    const url = new URL(buildTenantDatabaseUrl('tenant_user', password, 'tenant_example'));
    expect(decodeURIComponent(url.password)).toBe(password);
    expect(url.pathname).toBe('/tenant_example');
    expect(url.hash).toBe('');
    expect(url.hostname).toBe(process.env.TENANT_DB_HOST ?? 'tenant-db');
  }
});

import { describe, expect, it } from 'bun:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const repository = resolve(import.meta.dir, '../../../..');
const read = (path: string) => readFileSync(resolve(repository, path), 'utf8');

describe('tenant isolation architecture', () => {
  it('installs tenant context, tenant DB, and active-tenant checks before every API router', () => {
    const app = read('services/tenant-api/src/app.ts');
    const context = app.indexOf("app.use('/api', resolveTenantMiddleware");
    const database = app.indexOf("app.use('/api', getTenantDbMiddleware");
    const active = app.indexOf("app.use('/api', requireActiveTenant");
    const firstRouter = app.indexOf("app.use('/api/auth'");
    expect(context).toBeGreaterThan(-1);
    expect(database).toBeGreaterThan(context);
    expect(active).toBeGreaterThan(database);
    expect(firstRouter).toBeGreaterThan(active);

    const apiMounts = [...app.matchAll(/app\.use\('\/api\/[^']*'/g)].map((match) => match.index ?? -1);
    expect(apiMounts.every((index) => index >= context)).toBe(true);
  });

  it('keeps tenant records in tenant databases without legacy company or organization scope fields', () => {
    const schema = read('packages/prisma-tenant/schema.prisma')
      .replace(/\/\/\/?.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    expect(schema).not.toMatch(/^\s*(?:companyId|organizationId)\s+/m);
    expect(schema).toMatch(/model Workspace \{/);
    expect(schema).toMatch(/model WorkspaceMembership \{/);
  });

  it('contains no unsafe raw-query APIs in tenant service source', () => {
    const files = [
      'services/tenant-api/src',
      'packages/shared-middleware/src',
    ];
    const walk = (directory: string): string[] => readdirSync(resolve(repository, directory)).flatMap((name) => {
      const relative = `${directory}/${name}`;
      return statSync(resolve(repository, relative)).isDirectory() ? walk(relative) : [relative];
    });
    const source = files.flatMap(walk)
      .filter((file) => /\.(?:ts|tsx)$/.test(file) && !file.includes('/__tests__/') && !file.endsWith('.test.ts'))
      .map(read)
      .join('\n');
    expect(source).not.toContain('$queryRawUnsafe');
    expect(source).not.toContain('$executeRawUnsafe');
  });

  it('persists suspension before invalidating cached tenant context', () => {
    const routes = read('services/platform-api/src/routes/tenants.ts');
    const start = routes.indexOf("router.post('/:id/suspend'");
    const end = routes.indexOf("router.post('/:id/activate'", start);
    const suspend = routes.slice(start, end);
    expect(suspend.indexOf('data: { isActive: false }')).toBeGreaterThan(-1);
    expect(suspend.indexOf('invalidateTenantCache(tenant.slug)')).toBeGreaterThan(
      suspend.indexOf('data: { isActive: false }'),
    );
  });
});

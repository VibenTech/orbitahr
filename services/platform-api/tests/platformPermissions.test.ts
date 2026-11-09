import { describe, expect, it, mock } from 'bun:test';
import { expandPlatformPermissions, PLATFORM_PERMISSION_CATALOG } from '../src/services/platformPermissions';
let profileRow: any = null;
mock.module('../src/db', () => ({ masterPrisma: { platformAdmin: { findUnique: async () => profileRow } } }));
const { permissionForRoute, requirePlatformPermission } = await import('../src/middleware/requirePlatformPermission');

describe('platform module action permissions', () => {
  it('defines unique grants for every module', () => {
    const keys = PLATFORM_PERMISSION_CATALOG.map((permission) => permission.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const area of ['Dashboard', 'Tenants', 'Demo Requests', 'Marketing', 'SMTP & Mail', 'Email Templates', 'Storage', 'Website CMS', 'Platform Access']) {
      expect(PLATFORM_PERMISSION_CATALOG.some((permission) => permission.area === area)).toBe(true);
    }
  });

  it('maps template operations to separate grants and denies unknown mutations', () => {
    for (const [method, path, permission] of [
      ['POST', '/', 'templates.create'], ['PUT', '/template-id', 'templates.edit'],
      ['POST', '/template-id/archive', 'templates.archive'], ['POST', '/template-id/publish', 'templates.publish'],
      ['POST', '/template-id/send', 'templates.send'], ['PUT', '/branding', 'templates.manage_branding'],
      ['POST', '/images', 'templates.upload_images'],
    ]) expect(permissionForRoute('templates', { method: method!, path: path! })).toBe(permission);
    expect(permissionForRoute('templates', { method: 'POST', path: '/unknown/action' })).toBeNull();
    expect(permissionForRoute('templates', { method: 'DELETE', path: '/template-id' })).toBeNull();
  });

  it('preserves legacy management roles without granting send or publish', () => {
    const permissions = expandPlatformPermissions(['templates.manage', 'unknown.grant']);
    expect(permissions).toContain('templates.create');
    expect(permissions).toContain('templates.edit');
    expect(permissions).toContain('templates.archive');
    expect(permissions).not.toContain('templates.send');
    expect(permissions).not.toContain('templates.publish');
    expect(permissions).not.toContain('unknown.grant');
  });

  it('keeps individual grants isolated', () => {
    expect(expandPlatformPermissions(['templates.create'])).toEqual(['templates.create']);
    expect(expandPlatformPermissions(['mail.view_logs'])).toEqual(['mail.view_logs']);
  });
  it('enforces assigned actions on the API and rejects inactive accounts', async () => {
    profileRow = { id: 'user', email: 'user@example.test', name: 'User', cmsRole: 'EDITOR', isActive: true, platformRoles: [{ role: { id: 'role', name: 'Creator', permissionKeys: ['templates.create'] } }] };
    const req = { platformAdmin: { adminId: 'user' } } as any;
    let status = 200;
    const res = { status(code: number) { status = code; return this; }, json() { return this; } } as any;
    let allowed = false;
    await requirePlatformPermission('templates.create')(req, res, () => { allowed = true; });
    expect(allowed).toBe(true);
    allowed = false;
    await requirePlatformPermission('templates.publish')(req, res, () => { allowed = true; });
    expect(allowed).toBe(false);
    expect(status).toBe(403);
    profileRow.isActive = false;
    await requirePlatformPermission('templates.create')(req, res, () => { allowed = true; });
    expect(allowed).toBe(false);
    expect(status).toBe(403);
  });

  it('requires CMS Owner in addition to an access-management grant', async () => {
    profileRow = { id: 'user', cmsRole: 'EDITOR', isActive: true, platformRoles: [{ role: { permissionKeys: ['platform_access.manage'] } }] };
    let status = 200;
    let allowed = false;
    const res = { status(code: number) { status = code; return this; }, json() { return this; } } as any;
    await requirePlatformPermission('platform_access.manage')({ platformAdmin: { adminId: 'user' } } as any, res, () => { allowed = true; });
    expect(allowed).toBe(false);
    expect(status).toBe(403);
  });

});

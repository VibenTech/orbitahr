import type { NextFunction, Request, Response } from 'express';
import { masterPrisma } from '../db';
import { platformFail } from '../utils/platformJson';
import { expandPlatformPermissions, type PlatformPermission } from '../services/platformPermissions';

export interface PlatformAccessProfile {
  admin: { id: string; email: string; name: string; cmsRole: 'OWNER' | 'EDITOR' | 'PUBLISHER' };
  roles: Array<{ id: string; name: string; description: string | null; isSystem: boolean }>;
  permissions: PlatformPermission[];
}

export async function loadPlatformAccessProfile(adminId: string): Promise<PlatformAccessProfile | null> {
  const row = await masterPrisma.platformAdmin.findUnique({
    where: { id: adminId },
    select: {
      id: true, email: true, name: true, cmsRole: true, isActive: true,
      platformRoles: { select: { role: { select: { id: true, name: true, description: true, isSystem: true, permissionKeys: true } } } },
    },
  });
  if (!row?.isActive) return null;

  const permissions = expandPlatformPermissions(row.platformRoles.flatMap(({ role }) => role.permissionKeys));
  return {
    admin: { id: row.id, email: row.email, name: row.name, cmsRole: row.cmsRole },
    roles: row.platformRoles.map(({ role }) => ({ id: role.id, name: role.name, description: role.description, isSystem: role.isSystem })),
    permissions,
  };
}

export function requirePlatformPermission(permission: PlatformPermission) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const adminId = req.platformAdmin?.adminId;
      if (!adminId) return platformFail(res, 401, 'Authentication required');
      const profile = await loadPlatformAccessProfile(adminId);
      if (!profile) return platformFail(res, 403, 'Active platform admin account required');
      if (permission === 'platform_access.manage' && profile.admin.cmsRole !== 'OWNER') {
        return platformFail(res, 403, 'CMS Owner permission is required to manage platform access');
      }
      if (!profile.permissions.includes(permission)) return platformFail(res, 403, `Missing platform permission: ${permission}`);
      next();
    } catch (error) {
      next(error);
    }
  };
}

type PlatformArea = 'dashboard' | 'tenants' | 'demo_requests' | 'marketing' | 'mail' | 'templates' | 'storage';

export function permissionForRoute(area: PlatformArea, req: Pick<Request, 'method' | 'path'>): PlatformPermission | null {
  const method = req.method.toUpperCase();
  const path = req.path.replace(/\/$/, '') || '/';
  if (area === 'dashboard') return method === 'GET' ? 'dashboard.view' : null;
  if (area === 'tenants') {
    if (method === 'GET') return path.endsWith('/usage') ? 'tenants.view_usage' : 'tenants.view';
    if (method === 'POST' && path === '/') return 'tenants.create';
    if (method === 'PUT' && /^\/[^/]+$/.test(path)) return 'tenants.edit';
    if (method === 'POST' && /\/suspend$|\/activate$/.test(path)) return 'tenants.manage_status';
    if (method === 'DELETE' && /^\/[^/]+$/.test(path)) return 'tenants.delete';
    if (method === 'POST' && path.endsWith('/admin-user')) return 'tenants.create_admin';
    if (method === 'POST' && path.endsWith('/reset-password')) return 'tenants.reset_admin_password';
    if (method === 'POST' && path.endsWith('/resend-credentials')) return 'tenants.resend_credentials';
    if (method === 'POST' && path.endsWith('/impersonate')) return 'tenants.impersonate';
    return null;
  }
  if (area === 'demo_requests') {
    if (method === 'GET') return 'demo_requests.view';
    if (method === 'PUT') return 'demo_requests.update';
    if (method === 'POST' && path.endsWith('/resend-confirmation')) return 'demo_requests.resend_confirmation';
    if (method === 'POST' && path.endsWith('/convert')) return 'demo_requests.convert';
    return null;
  }
  if (area === 'marketing') {
    if (method === 'GET' && path === '/leads/export') return 'marketing.export_leads';
    if (method === 'GET') return 'marketing.view';
    if (method === 'POST' && (path === '/leads' || path === '/leads/import')) return 'marketing.create_leads';
    if (method === 'POST' && path.endsWith('/notes')) return 'marketing.edit_leads';
    if (method === 'PUT' && /^\/leads\/[^/]+$/.test(path)) return 'marketing.edit_leads';
    if ((method === 'POST' && path.endsWith('/tasks')) || (method === 'PUT' && path.startsWith('/tasks/'))) return 'marketing.manage_tasks';
    if ((method === 'POST' || method === 'PUT' || method === 'DELETE') && path.startsWith('/audiences')) return 'marketing.manage_audiences';
    if ((method === 'POST' || method === 'PUT') && path.startsWith('/automations')) return 'marketing.manage_automations';
    if (method === 'POST' && path.endsWith('/approve')) return 'marketing.approve';
    if (method === 'POST' && path.endsWith('/send-test')) return 'marketing.send_test';
    if (method === 'POST' && /\/(broadcast|pause|resume|cancel|retry)$/.test(path)) return 'marketing.broadcast';
    if ((method === 'POST' && path === '/campaigns') || (method === 'PUT' && /^\/campaigns\/[^/]+$/.test(path))) return 'marketing.manage_campaigns';
    return null;
  }
  if (area === 'mail') {
    if (method === 'GET' && path === '/smtp') return 'mail.view_settings';
    if (method === 'PUT' && path === '/smtp') return 'mail.manage_settings';
    if (method === 'POST' && path === '/smtp/test') return 'mail.test_connection';
    if (method === 'GET' && (path === '/mail-logs' || path.startsWith('/mail-logs/'))) return 'mail.view_logs';
    return null;
  }
  if (area === 'templates') {
    if (method === 'GET') return 'templates.view';
    if (method === 'POST' && /^\/[^/]+\/send$/.test(path)) return 'templates.send';
    if (method === 'POST' && /^\/[^/]+\/publish$/.test(path)) return 'templates.publish';
    if (method === 'POST' && /^\/[^/]+\/archive$/.test(path)) return 'templates.archive';
    if (method === 'POST' && path === '/images') return 'templates.upload_images';
    if (method === 'PUT' && path === '/branding') return 'templates.manage_branding';
    if (method === 'POST' && path === '/') return 'templates.create';
    if (method === 'PUT' && /^\/[^/]+$/.test(path)) return 'templates.edit';
    return null;
  }
  if (area === 'storage') {
    if (method === 'GET' && path.startsWith('/tenants/') && (path.endsWith('/objects') || path.endsWith('/object-file'))) return 'storage.view_tenant_media';
    if (method === 'GET') return 'storage.view';
    if (method === 'PUT' || method === 'PATCH') return 'storage.manage_limits';
    return null;
  }
  return null;
}

/** Resolve each API operation to one grant; unknown future operations fail closed. */
export function requirePlatformAreaPermission(area: PlatformArea) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const permission = permissionForRoute(area, req);
      if (!permission) return platformFail(res, 403, 'No platform permission is configured for this operation');
      const adminId = req.platformAdmin?.adminId;
      if (!adminId) return platformFail(res, 401, 'Authentication required');
      const profile = await loadPlatformAccessProfile(adminId);
      if (!profile) return platformFail(res, 403, 'Active platform admin account required');
      if (!profile.permissions.includes(permission)) return platformFail(res, 403, `Missing platform permission: ${permission}`);
      next();
    } catch (error) {
      next(error);
    }
  };
}

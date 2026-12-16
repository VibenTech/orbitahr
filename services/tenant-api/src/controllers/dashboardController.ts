import type { Request, Response } from 'express';
import { planIncludesModule } from '@orbitahr/shared-types';
import { dashboardService, type DashboardViewer } from '../services/dashboardService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

/** Row-visibility scope for the summary aggregates, from the viewer's `dashboard:view`
 *  grant. Defaults to 'own' when no scope resolves, so a misconfigured role under-reports
 *  rather than leaking the whole org. */
async function viewerFor(req: Request): Promise<DashboardViewer> {
  const user = req.user!;
  const base = { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null };
  // Figures of a module the plan doesn't include are left out, for Super Admins too.
  const included = (module: string) => planIncludesModule(module, req.tenant!.features);
  if (user.isSuperAdmin) {
    const all = (module: string) => (included(module) ? 'all' as const : null);
    return {
      ...base, scope: 'all', isSuperAdmin: true, payrollScope: all('payroll'),
      decides: { leave: all('leave'), expense: all('expense'), overtime: all('overtime'), encashment: all('leave-encashment') },
    };
  }
  const reach = async (module: string, action: string) =>
    included(module) ? resolveWidestScope(user.userId, user.workspaceId!, module, action, getDb(req)) : null;
  const [scope, leave, expense, overtime, encashment, payrollScope] = await Promise.all([
    reach('dashboard', 'view'),
    reach('leave', 'approve'), reach('expense', 'approve'), reach('overtime', 'approve'), reach('leave-encashment', 'approve'),
    reach('payroll', 'view'),
  ]);
  return { ...base, scope: scope ?? 'own', decides: { leave, expense, overtime, encashment }, payrollScope };
}

export class DashboardController {
  // GET /api/dashboard/summary
  async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      // Recent-activity feed exposes audit entries — only for users who can see audit logs.
      const includeActivity =
        planIncludesModule('audit-logs', req.tenant!.features) &&
        (user.isSuperAdmin === true || user.permissions.includes('audit-logs:view'));
      const data = await dashboardService.getSummary(
        { includeActivity, workspaceId: user.workspaceId!, viewer: await viewerFor(req) },
        getDb(req),
      );
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'dashboard.summary', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load dashboard')));
    }
  }

  // GET /api/dashboard/panels — panel config for the current user's role
  async getMyPanels(req: Request, res: Response): Promise<void> {
    try {
      const roleId = req.user!.roleId;
      const panels = roleId ? await dashboardService.getPanelConfig(roleId, getDb(req)) : [];
      res.json({ success: true, data: { roleId, panels } });
    } catch (error) {
      logApiError(req, 'dashboard.panels.me', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load panel config')));
    }
  }

  // GET /api/dashboard/panels/:roleId — config for a specific role (settings)
  async getRolePanels(req: Request, res: Response): Promise<void> {
    try {
      const roleId = req.params.roleId as string;
      const panels = await dashboardService.getPanelConfig(roleId, getDb(req));
      res.json({ success: true, data: { roleId, panels } });
    } catch (error) {
      logApiError(req, 'dashboard.panels.role', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load panel config')));
    }
  }

  // PUT /api/dashboard/panels/:roleId — replace the panel list for a role
  async saveRolePanels(req: Request, res: Response): Promise<void> {
    try {
      const roleId = req.params.roleId as string;
      const raw = req.body?.panels;
      if (!Array.isArray(raw) || raw.length > 50) {
        res.status(400).json(errorResponse('panels must be an array of at most 50 entries'));
        return;
      }
      const panels = raw.map((p: unknown) => {
        if (typeof p === 'string') return { id: p };
        const o = p as { id?: unknown; title?: unknown; category?: unknown };
        if (typeof o?.id !== 'string' || !o.id.trim()) throw new Error('Each panel needs an id');
        return {
          id: o.id.trim(),
          title: typeof o.title === 'string' ? o.title : undefined,
          category: typeof o.category === 'string' ? o.category : undefined,
        };
      });
      const saved = await dashboardService.savePanelConfig(roleId, panels, getDb(req));
      res.json({ success: true, message: 'Panel configuration saved', data: { roleId, panels: saved } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save panel config';
      const status = message === 'Role not found' ? 404 : 400;
      res.status(status).json(errorResponse(message));
    }
  }
}

const dashboardController = new DashboardController();
export default dashboardController;

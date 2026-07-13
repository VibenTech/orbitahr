import type { Request, Response } from 'express';
import { benefitService, type EnrollmentViewer } from '../services/benefitService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const BENEFITS_READ_FIELD_MAP: Record<string, readonly string[]> = {
  plan_name: ['name', 'planName'],
  provider: ['provider'],
  tier: ['tier'],
  premium: ['premium'],
  coverage: ['coverage'],
  enrolled: ['enrolledCount'],
};

const BENEFITS_WRITE_FIELD_MAP: Record<string, readonly string[]> = {
  plan_name: ['name', 'planName'],
  provider: ['provider'],
  tier: ['tier'],
  premium: ['premium'],
  coverage: ['coverage'],
  enrolled: ['enrolledCount'],
};

const BENEFITS_READ_ALWAYS_KEEP = ['id', 'workspaceId', 'createdAt', 'updatedAt', 'isActive'];
const BENEFITS_WRITE_ALWAYS_ALLOW = ['id', 'workspaceId', 'isActive', 'description'];

async function viewerFor(req: Request, action: string): Promise<EnrollmentViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'benefits', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

export class BenefitController {
  // GET /api/benefits — plans (workspace-wide, not employee-scoped)
  async listPlans(req: Request, res: Response): Promise<void> {
    try {
      const rows = await benefitService.listPlans(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'benefits', 'view'), BENEFITS_READ_FIELD_MAP);
      res.json({ success: true, data: filterFields(rows, rule, BENEFITS_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'benefits.plans.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load benefit plans')));
    }
  }

  // GET /api/benefits/:id
  async getPlanById(req: Request, res: Response): Promise<void> {
    try {
      const row = await benefitService.getPlanById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Benefit plan not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'benefits', 'view'), BENEFITS_READ_FIELD_MAP);
      res.json({ success: true, data: filterFields(row, rule, BENEFITS_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'benefits.plans.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load benefit plan')));
    }
  }

  // POST /api/benefits
  async createPlan(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const createRule = expandFieldRule(getFieldRule(req, 'benefits', 'create'), BENEFITS_WRITE_FIELD_MAP);
      const violations = disallowedWriteFields(body, createRule, BENEFITS_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
        return;
      }
      const row = await benefitService.createPlan(
        {
          name: body.name,
          type: body.type,
          provider: body.provider,
          tier: body.tier,
          premium: body.premium !== undefined ? Number(body.premium) : undefined,
          coverage: body.coverage !== undefined ? Number(body.coverage) : undefined,
          description: body.description,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService.log(getDb(req), auditService.fromReq(req), 'Create', 'BenefitPlan', row.id, `Created benefit plan ${row.name}`).catch(() => null);
      const rule = expandFieldRule(getFieldRule(req, 'benefits', 'view'), BENEFITS_READ_FIELD_MAP);
      res.status(201).json({ success: true, message: 'Benefit plan created', data: filterFields(row, rule, BENEFITS_READ_ALWAYS_KEEP) });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create benefit plan'));
    }
  }

  // PATCH/PUT /api/benefits/:id
  async updatePlan(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const editRule = expandFieldRule(getFieldRule(req, 'benefits', 'edit'), BENEFITS_WRITE_FIELD_MAP);
      const violations = disallowedWriteFields(req.body ?? {}, editRule, BENEFITS_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
        return;
      }
      const row = await benefitService.updatePlan(id, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'Update', 'BenefitPlan', id, `Updated benefit plan ${row.name}`).catch(() => null);
      const rule = expandFieldRule(getFieldRule(req, 'benefits', 'view'), BENEFITS_READ_FIELD_MAP);
      res.json({ success: true, message: 'Benefit plan updated', data: filterFields(row, rule, BENEFITS_READ_ALWAYS_KEEP) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update benefit plan';
      res.status(message === 'Benefit plan not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/benefits/:id
  async removePlan(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await benefitService.softDeletePlan(id, req.user!.workspaceId!, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'Delete', 'BenefitPlan', id, 'Deleted benefit plan').catch(() => null);
      res.json({ success: true, message: 'Benefit plan deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete benefit plan';
      res.status(message === 'Benefit plan not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/benefits/bulk — { ids, action }
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      if (!['delete', 'archive', 'restore'].includes(action)) {
        res.status(400).json(errorResponse('action must be delete, archive or restore'));
        return;
      }
      const count = await benefitService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'benefits.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  // GET /api/benefits/analytics/cost
  async costAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const data = await benefitService.getCostAnalytics(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'benefits.analytics', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load cost analytics')));
    }
  }
}

const benefitController = new BenefitController();
export default benefitController;

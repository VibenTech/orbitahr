import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { benefitService, type EnrollmentViewer } from '../services/benefitService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

async function viewerFor(req: Request, action: string): Promise<EnrollmentViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'benefits', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

/** Cancelling requires owning the enrollment, or team/department/all edit scope. */
async function assertCanCancel(req: Request, enrollmentId: string): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true };
  const db = getDb(req);
  const enrollment = await db.benefitEnrollment.findFirst({
    where: { id: enrollmentId, benefitPlan: { workspaceId: user.workspaceId! } },
    select: { employeeId: true, employee: { select: { managerId: true, departmentId: true } } },
  });
  if (!enrollment) return { ok: false, status: 404, message: 'Enrollment not found' };
  if (enrollment.employeeId === user.employeeId) return { ok: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'benefits', 'edit', db);
  const { managerId, departmentId } = enrollment.employee;
  if (scope === 'all') return { ok: true };
  if (scope === 'team' && !!managerId && managerId === user.employeeId) return { ok: true };
  if (scope === 'department' && !!departmentId && departmentId === user.departmentId) return { ok: true };
  return { ok: false, status: 403, message: 'You can only cancel your own enrollment' };
}

/** Shaped as a plain CRUD resource (list/create/update) so the frontend's
 *  generic createCrudService can drive enrollment without bespoke wiring:
 *  create = enroll; update({status:'CANCELLED'}) = cancel. */
export class BenefitEnrollmentController {
  // GET /api/benefit-enrollments
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const page = req.query.page ? Number(req.query.page) : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : undefined;
      const rows = await benefitService.listEnrollments(viewer, req.user!.workspaceId!, getDb(req), { page, limit });
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'benefit-enrollments.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load enrollments')));
    }
  }

  // POST /api/benefit-enrollments — enroll
  async create(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const body = req.body ?? {};
      const employeeId = body.employeeId ?? body.employee;
      const benefitPlanId = body.benefitPlanId ?? body.planId ?? body.plan;
      if (employeeId && employeeId !== user.employeeId && !user.isSuperAdmin) {
        const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'benefits', 'create', getDb(req));
        if (scope !== 'team' && scope !== 'department' && scope !== 'all') {
          res.status(403).json(errorResponse('You can only enroll yourself'));
          return;
        }
      }
      const row = await benefitService.enroll(
        {
          employeeId,
          benefitPlanId,
          dependents: body.dependents !== undefined ? Number(body.dependents) : undefined,
          effectiveDate: body.effectiveDate,
        },
        user.employeeId ?? '',
        user.workspaceId!,
        getDb(req),
      );
      auditService.log(getDb(req), auditService.fromReq(req), 'Create', 'BenefitEnrollment', row.id, `Enrolled in ${row.planName}`).catch(() => null);
      res.status(201).json({ success: true, message: 'Enrolled successfully', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to enroll');
    }
  }

  // PATCH/PUT /api/benefit-enrollments/:id — status: 'CANCELLED' is the only supported transition
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const status = typeof req.body?.status === 'string' ? req.body.status.toUpperCase() : undefined;
      if (status !== 'CANCELLED') {
        res.status(400).json(errorResponse('Only cancelling an enrollment (status: CANCELLED) is supported'));
        return;
      }
      const guard = await assertCanCancel(req, id);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const row = await benefitService.cancelEnrollment(id, req.user!.workspaceId!, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'Update', 'BenefitEnrollment', id, 'Enrollment cancelled').catch(() => null);
      res.json({ success: true, message: 'Enrollment cancelled', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update enrollment';
      res.status(message === 'Enrollment not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/benefit-enrollments/:id — soft-cancel
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const guard = await assertCanCancel(req, id);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      await benefitService.cancelEnrollment(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Enrollment cancelled', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to cancel enrollment';
      res.status(message === 'Enrollment not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const benefitEnrollmentController = new BenefitEnrollmentController();
export default benefitEnrollmentController;

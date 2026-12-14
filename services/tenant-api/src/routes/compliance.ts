import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { complianceService, ComplianceValidationError, type ComplianceEntity } from '../services/complianceService';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const MODULE = 'compliance';

/* Field-level read policy for the compliance module — maps the Role Builder's
   catalog field ids (rbac.ts) to wire keys. One CRUD router serves several
   sub-entities (policies, documents, trainings, certifications, findings,
   reports) with divergent shapes, so every non-sensitive structural key is
   preserved via the always-keep list; only the sensitive `findings` field
   (audit findings count on report rows) is left excludable. */
const COMPLIANCE_READ_MAP: Record<string, readonly string[]> = {
  policy: ['name'],
  version: ['version'],
  effective_date: ['effectiveDate'],
  acknowledged: ['acknowledged', 'acknowledgedPercent'],
  owner: ['owner', 'ownerId', 'ownerName'],
  findings: ['findings', 'findingsCount'],
};
const COMPLIANCE_READ_ALWAYS_KEEP = [
  'id', 'name', 'title', 'category', 'version', 'effectiveDate', 'status',
  'acknowledged', 'acknowledgedPercent', 'ownerId', 'owner', 'ownerName', 'body',
  'requireAck', 'frequency', 'description', 'requirements', 'lastChecked',
  'lastCheckedAt', 'type', 'docType', 'fileUrl', 'size', 'sizeLabel', 'expires',
  'expiresAt', 'mandatory', 'assigned', 'completed', 'assignedCount',
  'completedCount', 'due', 'dueDate', 'userId', 'employeeId', 'employee', 'employeeName',
  'certification', 'issuer', 'issued', 'issuedAt', 'expiry', 'severity',
  'period', 'generatedAt', 'date', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

function wsId(req: Request): string {
  return req.user!.workspaceId!;
}

/**
 * Build a full workspace-scoped CRUD router for one compliance sub-entity.
 * Wired to the shared frontend CRUD client (list / :id / POST / PATCH /
 * DELETE / bulk / duplicate).
 */
function crudRouter(entity: ComplianceEntity, label: string): Router {
  const router = Router();
  router.use(authenticateToken);

  // Bulk must be declared before the /:id routes.
  router.post(
    '/bulk',
    requirePermission(`${MODULE}:edit`),
    body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
    body('action').isString(),
    validateRequest,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const count = await complianceService.bulk(entity, wsId(req), req.body.ids, req.body.action, getDb(req));
        res.json(successResponse({ count }, `${label} bulk ${req.body.action}`));
      } catch (err) {
        logApiError(req, `compliance.${entity}.bulk`, err);
        res.status(500).json(errorResponse('Internal server error', undefined, req));
      }
    },
  );

  router.get(
    '/',
    requirePermission(`${MODULE}:view`),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const rows = await complianceService.list(entity, wsId(req), getDb(req));
        const rule = expandFieldRule(getFieldRule(req, MODULE, 'view'), COMPLIANCE_READ_MAP);
        res.json(successResponse(filterFields(rows, rule, COMPLIANCE_READ_ALWAYS_KEEP), label));
      } catch (err) {
        logApiError(req, `compliance.${entity}.list`, err);
        res.status(500).json(errorResponse('Internal server error', undefined, req));
      }
    },
  );

  router.get(
    '/:id',
    requirePermission(`${MODULE}:view`),
    param('id').notEmpty(),
    validateRequest,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const row = await complianceService.getById(entity, wsId(req), String(req.params['id']), getDb(req));
        if (!row) {
          res.status(404).json(errorResponse(`${label} not found`));
          return;
        }
        const rule = expandFieldRule(getFieldRule(req, MODULE, 'view'), COMPLIANCE_READ_MAP);
        res.json(successResponse(filterFields(row, rule, COMPLIANCE_READ_ALWAYS_KEEP), label));
      } catch (err) {
        logApiError(req, `compliance.${entity}.get`, err);
        res.status(500).json(errorResponse('Internal server error', undefined, req));
      }
    },
  );

  router.post(
    '/',
    requirePermission(`${MODULE}:create`),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const row = await complianceService.create(entity, wsId(req), req.body, getDb(req));
        res.status(201).json(successResponse(row, `${label} created`));
      } catch (err) {
        if (err instanceof ComplianceValidationError) {
          res.status(400).json(errorResponse(err.message));
          return;
        }
        logApiError(req, `compliance.${entity}.create`, err);
        res.status(500).json(errorResponse('Internal server error', undefined, req));
      }
    },
  );

  router.post(
    '/:id/duplicate',
    requirePermission(`${MODULE}:create`),
    param('id').notEmpty(),
    validateRequest,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const row = await complianceService.duplicate(entity, wsId(req), String(req.params['id']), getDb(req));
        if (!row) {
          res.status(404).json(errorResponse(`${label} not found`));
          return;
        }
        res.status(201).json(successResponse(row, `${label} duplicated`));
      } catch (err) {
        if (err instanceof ComplianceValidationError) {
          res.status(400).json(errorResponse(err.message));
          return;
        }
        logApiError(req, `compliance.${entity}.duplicate`, err);
        res.status(500).json(errorResponse('Internal server error', undefined, req));
      }
    },
  );

  const updateHandler = async (req: Request, res: Response): Promise<void> => {
    try {
      const row = await complianceService.update(entity, wsId(req), String(req.params['id']), req.body, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse(`${label} not found`));
        return;
      }
      res.json(successResponse(row, `${label} updated`));
    } catch (err) {
      if (err instanceof ComplianceValidationError) {
        res.status(400).json(errorResponse(err.message));
        return;
      }
      logApiError(req, `compliance.${entity}.update`, err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  };
  router.patch('/:id', requirePermission(`${MODULE}:edit`), param('id').notEmpty(), validateRequest, updateHandler);
  router.put('/:id', requirePermission(`${MODULE}:edit`), param('id').notEmpty(), validateRequest, updateHandler);

  router.delete(
    '/:id',
    requirePermission(`${MODULE}:delete`),
    param('id').notEmpty(),
    validateRequest,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const ok = await complianceService.remove(entity, wsId(req), String(req.params['id']), getDb(req));
        if (!ok) {
          res.status(404).json(errorResponse(`${label} not found`));
          return;
        }
        res.json(successResponse(null, `${label} deleted`));
      } catch (err) {
        logApiError(req, `compliance.${entity}.delete`, err);
        res.status(500).json(errorResponse('Internal server error', undefined, req));
      }
    },
  );

  return router;
}

/* ----------------------------------------------------------------------------
 * Policies router (/api/compliance) — CRUD + overview + audit action
 * -------------------------------------------------------------------------- */

const policiesRouter = crudRouter('policies', 'Compliance policy');

// GET /api/compliance/overview — dashboard aggregation. Declared on the same
// router; Express matches this literal path before the CRUD `/:id` route only
// if declared first, so we register it up front via a dedicated sub-router.
const overviewRouter = Router();
overviewRouter.use(authenticateToken);
overviewRouter.get(
  '/overview',
  requirePermission(`${MODULE}:view`),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await complianceService.overview(wsId(req), getDb(req));
      res.json(successResponse(data, 'Compliance overview'));
    } catch (err) {
      logApiError(req, 'compliance.overview', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);
overviewRouter.post(
  '/audit',
  requirePermission(`${MODULE}:create`),
  body('title').notEmpty().withMessage('title is required'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const row = await complianceService.createFinding(wsId(req), req.body, getDb(req));
      res.status(201).json(successResponse(row, 'Audit finding logged'));
    } catch (err) {
      if (err instanceof ComplianceValidationError) {
        res.status(400).json(errorResponse(err.message));
        return;
      }
      logApiError(req, 'compliance.audit', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// Mount overview/audit ahead of the CRUD `/:id` matcher.
const complianceRouter = Router();
complianceRouter.use(overviewRouter);
complianceRouter.use(policiesRouter);

export default complianceRouter;

/* Sub-entity routers mounted at their own paths in app.ts. */
export const complianceDocumentsRouter = crudRouter('documents', 'Compliance document');
export const complianceTrainingsRouter = crudRouter('trainings', 'Compliance training');
export const employeeCertificationsRouter = crudRouter('certifications', 'Employee certification');
export const auditFindingsRouter = crudRouter('findings', 'Audit finding');
export const complianceReportsRouter = crudRouter('reports', 'Compliance report');

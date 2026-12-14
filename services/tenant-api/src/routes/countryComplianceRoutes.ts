import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { ComplianceValidationError } from '../services/complianceService';
import { countryComplianceService } from '../services/countryComplianceService';

const MODULE = 'compliance';

function wsId(req: Request): string {
  return req.user!.workspaceId!;
}

const router = Router();
router.use(authenticateToken);

/**
 * GET /requirements - List document requirements (defaults + custom admin additions)
 */
router.get(
  '/requirements',
  requirePermission(`${MODULE}:view`),
  query('countryCode').optional().isString(),
  query('officeId').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const countryCode = req.query['countryCode'] ? String(req.query['countryCode']) : undefined;
      const officeId = req.query['officeId'] ? String(req.query['officeId']) : undefined;
      const db = getDb(req);

      const requirements = await countryComplianceService.getRequirements(wsId(req), countryCode, officeId, db);
      res.json(successResponse(requirements, 'Document requirements retrieved'));
    } catch (err) {
      logApiError(req, 'compliance.requirements.list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * POST /requirements - Admin: create a custom document requirement
 */
router.post(
  '/requirements',
  requirePermission(`${MODULE}:create`),
  body('countryCode').isString().notEmpty().withMessage('countryCode is required'),
  body('name').isString().notEmpty().withMessage('Name is required'),
  body('category').optional().isString(),
  body('description').optional().isString(),
  body('isMandatory').optional().isBoolean(),
  body('isExpatOnly').optional().isBoolean(),
  body('requiresExpiry').optional().isBoolean(),
  body('expiryNoticeDays').optional().isInt(),
  body('officeId').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const requirement = await countryComplianceService.createRequirement(wsId(req), req.body, db);
      res.status(201).json(successResponse(requirement, 'Document requirement created'));
    } catch (err) {
      logApiError(req, 'compliance.requirements.create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * PATCH /requirements/:id - Admin: update requirement
 */
router.patch(
  '/requirements/:id',
  requirePermission(`${MODULE}:edit`),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      await countryComplianceService.updateRequirement(wsId(req), String(req.params['id']), req.body, db);
      res.json(successResponse(null, 'Document requirement updated'));
    } catch (err) {
      logApiError(req, 'compliance.requirements.update', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * DELETE /requirements/:id - Admin: delete requirement
 */
router.delete(
  '/requirements/:id',
  requirePermission(`${MODULE}:delete`),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      await countryComplianceService.deleteRequirement(wsId(req), String(req.params['id']), db);
      res.json(successResponse(null, 'Document requirement deleted'));
    } catch (err) {
      logApiError(req, 'compliance.requirements.delete', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * GET /employees/:employeeId/docs - Employee document checklist & uploads
 */
router.get(
  '/employees/:employeeId/docs',
  requirePermission(`${MODULE}:view`),
  param('employeeId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const docs = await countryComplianceService.listEmployeeDocs(wsId(req), String(req.params['employeeId']), db);
      res.json(successResponse(docs, 'Employee compliance documents retrieved'));
    } catch (err) {
      if (err instanceof Error && err.message === 'Employee not found') {
        res.status(404).json(errorResponse('Employee not found'));
        return;
      }
      logApiError(req, 'compliance.employeeDocs.list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * GET /employees/:employeeId/required-documents - Resolve required document metadata fields for onboarding
 */
router.get(
  '/employees/:employeeId/required-documents',
  requirePermission(`${MODULE}:view`),
  param('employeeId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const result = await countryComplianceService.getRequiredDocumentsForEmployee(
        wsId(req),
        String(req.params['employeeId']),
        db,
      );
      res.json(successResponse(result, 'Required documents retrieved'));
    } catch (err) {
      if (err instanceof Error && err.message === 'Employee not found') {
        res.status(404).json(errorResponse('Employee not found'));
        return;
      }
      logApiError(req, 'compliance.employeeDocs.required', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * POST /employees/:employeeId/docs - Upsert employee document details/uploads
 */
router.post(
  '/employees/:employeeId/docs',
  requirePermission(`${MODULE}:edit`),
  param('employeeId').notEmpty(),
  body('name').isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const doc = await countryComplianceService.upsertEmployeeDoc(
        wsId(req),
        String(req.params['employeeId']),
        req.body,
        db,
      );
      res.json(successResponse(doc, 'Employee compliance document updated'));
    } catch (err) {
      if (err instanceof ComplianceValidationError) {
        res.status(400).json(errorResponse(err.message));
        return;
      }
      logApiError(req, 'compliance.employeeDocs.upsert', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * PATCH /docs/:docId/verify - HR verify document
 */
router.patch(
  '/docs/:docId/verify',
  requirePermission(`${MODULE}:approve`),
  param('docId').notEmpty(),
  body('status').isIn(['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const found = await countryComplianceService.verifyEmployeeDoc(
        wsId(req),
        String(req.params['docId']),
        req.body.status,
        req.body.notes,
        db,
      );
      if (!found) {
        res.status(404).json(errorResponse('Document not found'));
        return;
      }
      res.json(successResponse(null, `Document verification status set to ${req.body.status}`));
    } catch (err) {
      logApiError(req, 'compliance.employeeDocs.verify', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * GET /visas - List visa records
 */
router.get(
  '/visas',
  requirePermission(`${MODULE}:view`),
  query('employeeId').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const employeeId = req.query['employeeId'] ? String(req.query['employeeId']) : undefined;
      const visas = await countryComplianceService.listVisaRecords(wsId(req), employeeId, db);
      res.json(successResponse(visas, 'Visa records retrieved'));
    } catch (err) {
      logApiError(req, 'compliance.visas.list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * POST /visas - Upsert visa record
 */
router.post(
  '/visas',
  requirePermission(`${MODULE}:edit`),
  body('employeeId').isString().notEmpty(),
  body('visaType').isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const visa = await countryComplianceService.upsertVisaRecord(wsId(req), req.body, db);
      res.status(201).json(successResponse(visa, 'Visa record updated'));
    } catch (err) {
      if (err instanceof ComplianceValidationError) {
        res.status(400).json(errorResponse(err.message));
        return;
      }
      logApiError(req, 'compliance.visas.upsert', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * GET /overview - Compliance regional dashboard metrics
 */
router.get(
  '/overview',
  requirePermission(`${MODULE}:view`),
  query('countryCode').optional().isString(),
  query('officeId').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const countryCode = req.query['countryCode'] ? String(req.query['countryCode']) : undefined;
      const officeId = req.query['officeId'] ? String(req.query['officeId']) : undefined;

      const overview = await countryComplianceService.getComplianceOverview(wsId(req), countryCode, officeId, db);
      res.json(successResponse(overview, 'Compliance overview retrieved'));
    } catch (err) {
      logApiError(req, 'compliance.overview', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;

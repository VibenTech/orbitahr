import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { complianceService } from '../services/complianceService';
import { hasPermission } from '../utils/hasPermission';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}
function role(req: Request): string {
  return (req.user as any)?.role ?? 'EMPLOYEE';
}

// ── 1. Legal Entities & Assignment ──

router.get('/entities', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.listLegalEntities(db(req));
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to list legal entities') });
  }
});

router.post('/entities', requirePermission('compliance:create') as any, [
  body('name').notEmpty().withMessage('Name is required'),
  body('country').notEmpty().withMessage('Country is required'),
  body('currency').notEmpty().withMessage('Currency is required'),
  body('taxId').notEmpty().withMessage('Tax ID is required'),
  body('registrationNumber').notEmpty().withMessage('Registration Number is required'),
  body('address').optional().isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.createLegalEntity(db(req), req.body);
    res.status(201).json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to create legal entity') });
  }
});

router.post('/employees/:userId/assign-entity', requirePermission('compliance:edit') as any, [
  param('userId').notEmpty().withMessage('User ID is required'),
  body('legalEntityId').optional({ nullable: true }).isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.assignEmployeeToEntity(db(req), req.params.userId as string, req.body.legalEntityId ?? null);
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to assign legal entity') });
  }
});

// ── 2. Work Visas & Immigration ──

router.get('/visas', [
  query('expiringSoon').optional().isBoolean(),
  query('userId').optional().isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const expiringSoon = req.query.expiringSoon === 'true';
    const filterUserId = req.query.userId as string | undefined;

    const canViewAll = hasPermission(req.user!, 'compliance:view');
    const targetUserId = canViewAll ? filterUserId : uid(req);

    const r = await complianceService.listWorkVisas(db(req), {
      userId: targetUserId,
      expiringSoon
    });
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to list work visas') });
  }
});

router.post('/visas', requirePermission('compliance:create') as any, [
  body('userId').notEmpty().withMessage('User ID is required'),
  body('visaType').notEmpty().withMessage('Visa type is required'),
  body('visaNumber').notEmpty().withMessage('Visa number is required'),
  body('issueDate').isISO8601().withMessage('Valid issue date is required'),
  body('expiryDate').isISO8601().withMessage('Valid expiry date is required'),
  body('status').notEmpty().withMessage('Status is required'),
  body('issuingCountry').notEmpty().withMessage('Issuing country is required'),
  body('documentUrl').optional({ nullable: true }).isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.createWorkVisa(db(req), {
      userId: req.body.userId,
      visaType: req.body.visaType,
      visaNumber: req.body.visaNumber,
      issueDate: new Date(req.body.issueDate),
      expiryDate: new Date(req.body.expiryDate),
      status: req.body.status,
      issuingCountry: req.body.issuingCountry,
      documentUrl: req.body.documentUrl ?? null
    });
    res.status(201).json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to create work visa') });
  }
});

router.put('/visas/:id', requirePermission('compliance:edit') as any, [
  param('id').notEmpty().withMessage('ID is required'),
  body('visaType').optional().isString(),
  body('visaNumber').optional().isString(),
  body('issueDate').optional().isISO8601(),
  body('expiryDate').optional().isISO8601(),
  body('status').optional().isString(),
  body('issuingCountry').optional().isString(),
  body('documentUrl').optional({ nullable: true }).isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const data = {
      ...req.body,
      ...(req.body.issueDate && { issueDate: new Date(req.body.issueDate) }),
      ...(req.body.expiryDate && { expiryDate: new Date(req.body.expiryDate) })
    };
    const r = await complianceService.updateWorkVisa(db(req), req.params.id as string, data);
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update work visa') });
  }
});

// ── 3. GDPR Compliance Requests ──

router.get('/gdpr', requirePermission('compliance:view') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.listGdprRequests(db(req));
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to list GDPR requests') });
  }
});

router.post('/gdpr', [
  body('requestType').isIn(['DELETE', 'EXPORT', 'ACCESS']).withMessage('Invalid request type'),
  body('notes').optional().isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    // Users can submit their own GDPR requests
    const u = await db(req).user.findUnique({ where: { id: uid(req) } });
    const email = u ? u.email : 'unknown@user.com';
    const r = await complianceService.createGdprRequest(db(req), uid(req), email, req.body.requestType, req.body.notes ?? null);
    res.status(201).json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to log GDPR request') });
  }
});

router.post('/gdpr/:id/process', requirePermission('compliance:edit') as any, param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.processGdprRequest(db(req), req.params.id as string);
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to process GDPR request') });
  }
});

// ── 4. Labor Compliance Checklists ──

router.get('/rules', [
  query('country').notEmpty().withMessage('Country is required'),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.listComplianceRules(db(req), req.query.country as string);
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to list compliance rules') });
  }
});

router.post('/rules/:id/toggle', requirePermission('compliance:edit') as any, param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.toggleComplianceRule(db(req), req.params.id as string);
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to toggle compliance rule') });
  }
});

// ── 5. International Tax Forms ──

router.get('/tax-forms', async (req: Request, res: Response): Promise<void> => {
  try {
    const filterUserId = req.query.userId as string | undefined;
    const targetUserId = (role(req) === 'EMPLOYEE') ? uid(req) : (filterUserId || uid(req));

    const r = await complianceService.listTaxForms(db(req), targetUserId);
    res.json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to list tax forms') });
  }
});

router.post('/tax-forms', [
  body('formName').notEmpty().withMessage('Form name is required'),
  body('taxYear').isInt().withMessage('Tax year must be integer'),
  body('fileUrl').optional({ nullable: true }).isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await complianceService.submitTaxForm(db(req), {
      userId: uid(req),
      formName: req.body.formName,
      taxYear: parseInt(req.body.taxYear),
      fileUrl: req.body.fileUrl ?? null
    });
    res.status(201).json(r);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to submit tax form') });
  }
});

export default router;

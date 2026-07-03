import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { expenseService } from '../services/expenseService';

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

// ── New Specialized Endpoints ──

router.get('/analytics', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.getExpenseAnalytics(db(req), {
      userId: uid(req),
      role: role(req),
    });
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve analytics') });
  }
});

router.get('/policies', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.listPolicies(db(req));
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve policies') });
  }
});

router.post('/policies', requirePermission('expenses:edit') as any, [
  body('category').notEmpty().withMessage('Category is required'),
  body('maxAmount').isFloat({ min: 0 }).withMessage('maxAmount must be positive'),
  body('requireReceipt').isBoolean(),
  body('isActive').isBoolean(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.updatePolicy(db(req), req.body.category, {
      maxAmount: parseFloat(req.body.maxAmount),
      requireReceipt: !!req.body.requireReceipt,
      isActive: !!req.body.isActive
    });
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update policy') });
  }
});

router.get('/trips', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.listTravelTrips(db(req), uid(req));
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve trips') });
  }
});

router.post('/trips', [
  body('name').notEmpty().withMessage('Name is required'),
  body('startDate').isISO8601().withMessage('startDate must be valid date'),
  body('endDate').isISO8601().withMessage('endDate must be valid date'),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.createTravelTrip(db(req), uid(req), {
      name: req.body.name,
      purpose: req.body.purpose,
      startDate: new Date(req.body.startDate),
      endDate: new Date(req.body.endDate)
    });
    res.status(201).json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to create trip') });
  }
});

router.get('/cards', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.listCorporateCards(db(req), uid(req));
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve cards') });
  }
});

router.get('/cards/:cardId/transactions', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.listCardTransactions(db(req), req.params.cardId as string);
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve card transactions') });
  }
});

router.post('/:id/link-transaction', [
  param('id').notEmpty().withMessage('Claim ID is required'),
  body('transactionId').notEmpty().withMessage('Transaction ID is required'),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await expenseService.linkCardTransaction(
      db(req),
      req.body.transactionId,
      req.params.id as string,
      uid(req)
    );
    if ('error' in result) {
      if (result.error === 'forbidden') {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
      if (result.error === 'already_expensed') {
        res.status(400).json({ success: false, message: 'Transaction already linked to an expense' });
        return;
      }
      res.status(400).json({ success: false, message: 'Claim must be in DRAFT status' });
      return;
    }
    res.status(201).json({ success: true, data: result.item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to link transaction') });
  }
});

router.get('/sync/settings', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.getSyncSettings(db(req));
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve sync settings') });
  }
});

router.post('/sync/settings', requirePermission('expenses:edit') as any, [
  body('provider').notEmpty().withMessage('Provider is required'),
  body('status').notEmpty().withMessage('Status is required'),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.updateSyncSettings(db(req), {
      provider: req.body.provider,
      status: req.body.status
    });
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update sync settings') });
  }
});

router.post('/sync/trigger', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await expenseService.triggerSync(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to run sync') });
  }
});

router.post('/ocr', [
  body('filename').notEmpty().withMessage('Filename is required'),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.runReceiptOCR(req.body.filename);
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to run receipt OCR') });
  }
});

router.get('/per-diem/tiers', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await expenseService.getPerDiemTiers();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to retrieve per-diem tiers') });
  }
});

// ── Standard Core Endpoints ──

router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const { claims, pagination } = await expenseService.listClaims(db(req), {
      userId: uid(req),
      role: role(req),
      page,
      status: req.query.status as string | undefined,
    });
    res.json({ success: true, data: claims, pagination });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to list claims') });
  }
});

router.get('/:id', param('id').notEmpty().withMessage('ID is required'), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await expenseService.getClaimById(db(req), req.params.id as string);
    if (!claim) {
      res.status(404).json({ success: false, message: 'Not found' });
      return;
    }
    if (!expenseService.canUserViewClaim(claim, uid(req), role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    res.json({ success: true, data: claim });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to get claim') });
  }
});

router.post('/', [
  body('title').notEmpty(),
  body('description').optional().isString(),
  body('travelTripId').optional({ nullable: true }).isString(),
  validateRequest
], async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await expenseService.createDraftClaim(
      db(req), 
      uid(req), 
      req.body.title, 
      req.body.description ?? null,
      req.body.travelTripId ?? null
    );
    res.status(201).json({ success: true, data: claim });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to create claim') });
  }
});

router.post('/:id/items', [
  param('id').notEmpty().withMessage('ID is required'),
  body('description').notEmpty(),
  body('amount').isFloat({ min: 0.01 }),
  body('category').notEmpty(),
  body('date').isISO8601(),
  body('receiptUrl').optional({ nullable: true }).isString(),
  body('receiptKey').optional({ nullable: true }).isString(),
  validateRequest,
], async (req: Request, res: Response): Promise<void> => {
  try {
    const { description, amount, category, date, receiptUrl, receiptKey } = req.body;
    const result = await expenseService.addItemToDraft(db(req), {
      claimId: req.params.id as string,
      ownerUserId: uid(req),
      description,
      amount: parseFloat(amount),
      category,
      date: new Date(date),
      receiptUrl,
      receiptKey,
    });
    if ('error' in result) {
      if (result.error === 'forbidden') {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
      res.status(400).json({ success: false, message: 'Can only add items to DRAFT claims' });
      return;
    }
    res.status(201).json({ success: true, data: result.item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to add item') });
  }
});

router.delete('/:id/items/:itemId', [param('id').notEmpty().withMessage('ID is required'), param('itemId').notEmpty().withMessage('itemId is required'), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await expenseService.removeItemFromDraft(db(req), req.params.id as string, req.params.itemId as string, uid(req));
    if ('error' in result) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    res.json({ success: true, message: 'Item removed' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to remove item') });
  }
});

router.post('/:id/submit', param('id').notEmpty().withMessage('ID is required'), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await expenseService.submitClaim(db(req), req.params.id as string, uid(req));
    if ('error' in result) {
      if (result.error === 'forbidden') {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
      if (result.error === 'already_submitted') {
        res.status(400).json({ success: false, message: 'Already submitted' });
        return;
      }
      res.status(400).json({ success: false, message: 'Add at least one expense item before submitting' });
      return;
    }
    res.json({ success: true, data: result.claim });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to submit claim') });
  }
});

router.post('/:id/approve', requirePermission('expenses:approve') as any, [param('id').notEmpty().withMessage('ID is required'), body('notes').optional().isLength({ max: 1000 }).withMessage('notes must not exceed 1000 characters'), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await expenseService.approveClaim(db(req), req.params.id as string, uid(req), req.body.notes ?? null);
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to approve claim') });
  }
});

router.post('/:id/reject', requirePermission('expenses:approve') as any, [param('id').notEmpty().withMessage('ID is required'), body('notes').optional().isLength({ max: 1000 }).withMessage('notes must not exceed 1000 characters'), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await expenseService.rejectClaim(db(req), req.params.id as string, uid(req), req.body.notes ?? null);
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to reject claim') });
  }
});

router.post('/:id/mark-paid', requirePermission('expenses:approve') as any, param('id').notEmpty().withMessage('ID is required'), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await expenseService.markPaid(db(req), req.params.id as string);
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to mark claim as paid') });
  }
});

router.delete('/:id', param('id').notEmpty().withMessage('ID is required'), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await expenseService.deleteDraftClaim(db(req), req.params.id as string, uid(req));
    if ('error' in result) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    res.json({ success: true, message: 'Claim deleted' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to delete claim') });
  }
});

export default router;

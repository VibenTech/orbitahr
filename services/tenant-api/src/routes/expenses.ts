import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requireHR } from '../middleware/auth';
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

router.post('/', [body('title').notEmpty(), body('description').optional().isString(), body('notes').optional().isLength({ max: 1000 }).withMessage('notes must not exceed 1000 characters'), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await expenseService.createDraftClaim(db(req), uid(req), req.body.title, req.body.description ?? null);
    res.status(201).json({ success: true, data: claim });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

router.post('/:id/items', [
  param('id').notEmpty().withMessage('ID is required'),
  body('description').notEmpty(),
  body('amount').isFloat({ min: 0.01 }),
  body('category').notEmpty(),
  body('date').isISO8601(),
  body('receiptUrl').optional().isString(),
  body('receiptKey').optional().isString(),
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

router.post('/:id/approve', requireHR as any, [param('id').notEmpty().withMessage('ID is required'), body('notes').optional().isLength({ max: 1000 }).withMessage('notes must not exceed 1000 characters'), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await expenseService.approveClaim(db(req), req.params.id as string, uid(req), req.body.notes ?? null);
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

router.post('/:id/reject', requireHR as any, [param('id').notEmpty().withMessage('ID is required'), body('notes').optional().isLength({ max: 1000 }).withMessage('notes must not exceed 1000 characters'), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await expenseService.rejectClaim(db(req), req.params.id as string, uid(req), req.body.notes ?? null);
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

router.post('/:id/mark-paid', requireHR as any, param('id').notEmpty().withMessage('ID is required'), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await expenseService.markPaid(db(req), req.params.id as string);
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

export default router;

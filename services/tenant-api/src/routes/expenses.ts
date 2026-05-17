import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
router.use(authenticateToken);

function db(req: Request) { return req.db as any; }
function uid(req: Request) { return req.user!.userId; }
function role(req: Request): string { return (req.user as any)?.role ?? 'EMPLOYEE'; }

const MANAGER_ROLES = ['ADMIN', 'HR', 'MANAGER'];

// GET /api/expenses — own claims (or all for HR/Admin)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const isManager = MANAGER_ROLES.includes(role(req));
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 20;
    const skip = (page - 1) * limit;
    const where: any = {};
    if (!isManager) where.userId = uid(req);
    if (req.query.status) where.status = req.query.status;

    const [claims, total] = await Promise.all([
      db(req).expenseClaim.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, firstName: true, lastName: true } }, items: true },
      }),
      db(req).expenseClaim.count({ where }),
    ]);
    res.json({ success: true, data: claims, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// GET /api/expenses/:id
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await db(req).expenseClaim.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, firstName: true, lastName: true } }, items: true, reviewer: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (!claim) { res.status(404).json({ success: false, message: 'Not found' }); return; }
    const isManager = MANAGER_ROLES.includes(role(req));
    if (!isManager && claim.userId !== uid(req)) { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    res.json({ success: true, data: claim });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/expenses — create draft claim
router.post('/', [body('title').notEmpty(), body('description').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await db(req).expenseClaim.create({
      data: { userId: uid(req), title: req.body.title, description: req.body.description ?? null },
      include: { items: true },
    });
    res.status(201).json({ success: true, data: claim });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/expenses/:id/items — add item to draft claim
router.post('/:id/items', [
  body('description').notEmpty(),
  body('amount').isFloat({ min: 0.01 }),
  body('category').notEmpty(),
  body('date').isISO8601(),
  body('receiptUrl').optional().isString(),
  body('receiptKey').optional().isString(),
  validateRequest,
], async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await db(req).expenseClaim.findUnique({ where: { id: req.params.id } });
    if (!claim || claim.userId !== uid(req)) { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    if (claim.status !== 'DRAFT') { res.status(400).json({ success: false, message: 'Can only add items to DRAFT claims' }); return; }

    const { description, amount, category, date, receiptUrl, receiptKey } = req.body;
    const item = await db(req).expenseItem.create({
      data: { claimId: req.params.id, description, amount: parseFloat(amount), category, date: new Date(date), receiptUrl, receiptKey },
    });
    // Recalculate total
    const items = await db(req).expenseItem.findMany({ where: { claimId: req.params.id } });
    const total = items.reduce((s: number, i: any) => s + Number(i.amount), 0);
    await db(req).expenseClaim.update({ where: { id: req.params.id }, data: { totalAmount: total } });

    res.status(201).json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// DELETE /api/expenses/:id/items/:itemId
router.delete('/:id/items/:itemId', async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await db(req).expenseClaim.findUnique({ where: { id: req.params.id } });
    if (!claim || claim.userId !== uid(req) || claim.status !== 'DRAFT') { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    await db(req).expenseItem.delete({ where: { id: req.params.itemId, claimId: req.params.id } });
    const items = await db(req).expenseItem.findMany({ where: { claimId: req.params.id } });
    const total = items.reduce((s: number, i: any) => s + Number(i.amount), 0);
    await db(req).expenseClaim.update({ where: { id: req.params.id }, data: { totalAmount: total } });
    res.json({ success: true, message: 'Item removed' });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/expenses/:id/submit
router.post('/:id/submit', async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await db(req).expenseClaim.findUnique({ where: { id: req.params.id }, include: { items: true } });
    if (!claim || claim.userId !== uid(req)) { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    if (claim.status !== 'DRAFT') { res.status(400).json({ success: false, message: 'Already submitted' }); return; }
    if (claim.items.length === 0) { res.status(400).json({ success: false, message: 'Add at least one expense item before submitting' }); return; }
    const updated = await db(req).expenseClaim.update({
      where: { id: req.params.id },
      data: { status: 'SUBMITTED', submittedAt: new Date() },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/expenses/:id/approve — HR/Manager/Admin only
router.post('/:id/approve', requireHR as any, [body('notes').optional().isString().isLength({ max: 1000 }), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await db(req).expenseClaim.update({
      where: { id: req.params.id },
      data: { status: 'APPROVED', reviewedById: uid(req), reviewedAt: new Date(), reviewNotes: req.body.notes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/expenses/:id/reject — HR/Manager/Admin only
router.post('/:id/reject', requireHR as any, [body('notes').optional().isString().isLength({ max: 1000 }), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await db(req).expenseClaim.update({
      where: { id: req.params.id },
      data: { status: 'REJECTED', reviewedById: uid(req), reviewedAt: new Date(), reviewNotes: req.body.notes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/expenses/:id/mark-paid — HR/Admin only
router.post('/:id/mark-paid', requireHR as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await db(req).expenseClaim.update({
      where: { id: req.params.id },
      data: { status: 'PAID', paidAt: new Date() },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// DELETE /api/expenses/:id — delete draft only
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const claim = await db(req).expenseClaim.findUnique({ where: { id: req.params.id } });
    if (!claim || claim.userId !== uid(req) || claim.status !== 'DRAFT') { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    await db(req).expenseClaim.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Claim deleted' });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

export default router;

import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { expenseService, type ExpenseViewer } from '../services/expenseService';
import { expenseCategoryService } from '../services/expenseCategoryService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { isEmployeeInScope, resolveEmployeeScope } from '../utils/employeeScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';
import { emailService } from '../services/emailService';
import { isEmailNotificationEnabled } from '../services/emailPreferences';

/* Read-side field-level policy for the expense module — maps the Role Builder's
   catalog field ids (rbac.ts) to the wire keys expenseService returns. The
   catalog marks `amount` sensitive, so excluding it in a role now actually
   strips the monetary fields from the response. */
const EXPENSE_READ_MAP: Record<string, readonly string[]> = {
  category: ['category', 'categoryCode'],
  amount: ['amount', 'currency', 'currencySymbol', 'currencyId'],
  date: ['date'],
  merchant: ['merchant'],
  description: ['description'],
  receipt: ['hasReceipt', 'receiptUrl'],
  status: ['status'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const EXPENSE_READ_ALWAYS_KEEP = [
  'id', 'employeeId', 'employeeName', 'departmentId', 'categoryId', 'project',
  'createdAt', 'updatedAt', 'deletedAt',
] as const;

async function viewerFor(req: Request, action: string): Promise<ExpenseViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'expense', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

/**
 * May the caller change (or delete) this claim? Their own claim only while it
 * is pending; anyone else's only with `expense:<action>` covering its owner.
 * An answer of `null` means "act as if it doesn't exist" (404).
 */
async function claimAccess(req: Request, id: string, action: 'edit' | 'delete'): Promise<'ok' | 'not-pending' | null> {
  const claim = await getDb(req).expense.findFirst({
    where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
    select: { employeeId: true, status: true },
  });
  if (!claim) return null;
  if (req.user!.employeeId && claim.employeeId === req.user!.employeeId) {
    return claim.status === 'PENDING' ? 'ok' : 'not-pending';
  }
  const scope = await resolveEmployeeScope(req, 'expense', action);
  return scope && isEmployeeInScope(scope, claim.employeeId) ? 'ok' : null;
}

export class ExpenseController {
  // GET /api/expenses
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const rows = await expenseService.list(
        {
          employeeId: typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          categoryId: typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined,
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const rule = expandFieldRule(getFieldRule(req, 'expense', 'view'), EXPENSE_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, EXPENSE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'expenses.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load expenses')));
    }
  }

  // GET /api/expenses/analytics
  async analytics(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const data = await expenseService.analytics(viewer, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'expenses.analytics', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load expense analytics')));
    }
  }

  // GET /api/expenses/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await expenseService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Expense not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'expense', 'view'), EXPENSE_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, EXPENSE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'expenses.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load expense')));
    }
  }

  // POST /api/expenses
  async create(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const body = req.body ?? {};
      // Only managers/HR/admin may file an expense on someone else's behalf.
      if (body.employeeId && body.employeeId !== user.employeeId && !user.isSuperAdmin) {
        const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'expense', 'create', getDb(req));
        if (scope !== 'team' && scope !== 'department' && scope !== 'all') {
          res.status(403).json(errorResponse('You can only create expenses for yourself'));
          return;
        }
      }
      const row = await expenseService.create(
        {
          employeeId: body.employeeId,
          categoryId: body.categoryId,
          amount: Number(body.amount),
          currencyId: body.currencyId ?? body.currency,
          date: body.date,
          merchant: body.merchant,
          description: body.description,
          hasReceipt: body.hasReceipt,
          receiptUrl: body.receiptUrl,
          project: body.project,
        },
        user.employeeId ?? '',
        user.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Expense', row.id, `Filed expense: ${row.category} ${row.amount}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Expense created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create expense');
    }
  }

  // PATCH/PUT /api/expenses/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const access = await claimAccess(req, id, 'edit');
      if (!access) {
        res.status(404).json(errorResponse('Expense not found'));
        return;
      }
      if (access === 'not-pending') {
        res.status(400).json(errorResponse('Only pending expenses can be edited'));
        return;
      }
      if ('employeeId' in (req.body ?? {})) {
        res.status(400).json(errorResponse('A claim cannot be moved to another employee'));
        return;
      }
      const row = await expenseService.update(id, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Expense', id, `Updated expense (${row.status})`)
        .catch(() => null);
      res.json({ success: true, message: 'Expense updated', data: row });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Expense not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to update expense');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // POST /api/expenses/:id/approve | reject | reimburse
  async transition(req: Request, res: Response, next: 'APPROVED' | 'REJECTED' | 'REIMBURSED'): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const existing = await db.expense.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
        select: { status: true, employeeId: true },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Expense not found'));
        return;
      }
      // Approve / reject / reimburse are decisions about someone's money: the
      // decider must have the claim's owner inside their `expense:approve` scope
      // (a team manager only decides for their team), and nobody but a Super
      // Admin may decide their own claim. Both used to be unchecked.
      const scope = await resolveEmployeeScope(req, 'expense', 'approve');
      if (!scope || !isEmployeeInScope(scope, existing.employeeId)) {
        res.status(404).json(errorResponse('Expense not found'));
        return;
      }
      if (!req.user!.isSuperAdmin && existing.employeeId === req.user!.employeeId) {
        res.status(403).json(errorResponse('You cannot approve, reject or reimburse your own expense'));
        return;
      }
      const row = await expenseService.transitionStatus(id, existing.status, next, db);
      if (next === 'APPROVED' || next === 'REJECTED') {
        void (async () => {
          if (!(await isEmailNotificationEnabled(db, 'expense_decision'))) return;
          const claim = await db.expense.findFirst({
            where: { id, workspaceId: req.user!.workspaceId! },
            select: { employee: { select: { email: true, firstName: true } } },
          });
          const employee = claim?.employee;
          if (employee?.email) await emailService.sendExpenseDecision(employee.email, employee.firstName, next === 'APPROVED' ? 'approved' : 'rejected', db).catch(() => null);
        })().catch(() => null);
      }
      auditService
        .log(db, auditService.fromReq(req), 'Update', 'Expense', id, `Expense ${next.toLowerCase()}`)
        .catch(() => null);
      res.json({ success: true, message: `Expense ${next.toLowerCase()}`, data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update expense status');
    }
  }

  // DELETE /api/expenses/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const access = await claimAccess(req, id, 'delete');
      if (!access) {
        res.status(404).json(errorResponse('Expense not found'));
        return;
      }
      if (access === 'not-pending') {
        res.status(400).json(errorResponse('A claim can only be withdrawn while it is pending'));
        return;
      }
      await expenseService.softDelete(id, req.user!.workspaceId!, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'Delete', 'Expense', id, 'Deleted expense').catch(() => null);
      res.json({ success: true, message: 'Expense deleted', data: { id } });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Expense not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to delete expense');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // POST /api/expenses/bulk — { ids, action }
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
      const count = await expenseService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'expenses.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  // ── Expense categories (master data) ──────────────────────────────

  // GET /api/expenses/categories
  async listCategories(req: Request, res: Response): Promise<void> {
    try {
      const rows = await expenseCategoryService.list(getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'expenses.categories.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load expense categories')));
    }
  }

  // GET /api/expenses/categories/:id
  async getCategory(req: Request, res: Response): Promise<void> {
    try {
      const row = await expenseCategoryService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Category not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'expenses.categories.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load expense category')));
    }
  }

  // POST /api/expenses/categories
  async createCategory(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await expenseCategoryService.create({ code: body.code, name: body.name, sortOrder: body.sortOrder }, getDb(req));
      res.status(201).json({ success: true, message: 'Category created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create category');
    }
  }

  // PATCH /api/expenses/categories/:id
  async updateCategory(req: Request, res: Response): Promise<void> {
    try {
      const row = await expenseCategoryService.update(req.params.id as string, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Category updated', data: row });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Category not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to update category');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // DELETE /api/expenses/categories/:id
  async removeCategory(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await expenseCategoryService.softDelete(id, getDb(req));
      res.json({ success: true, message: 'Category deleted', data: { id } });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Category not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to delete category');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }
}

const expenseController = new ExpenseController();
export default expenseController;

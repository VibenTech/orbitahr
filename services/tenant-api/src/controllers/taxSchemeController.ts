import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { taxSchemeService, type TaxSchemeRow } from '../services/taxSchemeService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { getFieldRule, canSeeField } from '../utils/fieldAccess';

/* RBAC-B3: bracket rates/exemptions feed the net-pay deduction calc; strip
   them from viewers whose payroll:view rule excludes deductions. */
function applySchemeFieldRule(req: Request, row: TaxSchemeRow) {
  const rule = getFieldRule(req, 'payroll', 'view');
  if (canSeeField(rule, 'deductions')) return row;
  return { ...row, brackets: row.brackets.map((b) => ({ ...b, ratePercent: null as number | null, exemption: null as number | null })) };
}

export class TaxSchemeController {
  // GET /api/tax-schemes
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await taxSchemeService.list(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows.map((r) => applySchemeFieldRule(req, r)) });
    } catch (error) {
      logApiError(req, 'tax-schemes.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load tax schemes')));
    }
  }

  // GET /api/tax-schemes/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await taxSchemeService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Tax scheme not found'));
        return;
      }
      res.json({ success: true, data: applySchemeFieldRule(req, row) });
    } catch (error) {
      logApiError(req, 'tax-schemes.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load tax scheme')));
    }
  }

  // POST /api/tax-schemes
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await taxSchemeService.create(
        { name: body.name, description: body.description, brackets: Array.isArray(body.brackets) ? body.brackets : undefined },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Tax scheme created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create tax scheme');
    }
  }

  // PATCH/PUT /api/tax-schemes/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await taxSchemeService.update(req.params.id as string, req.user!.workspaceId!, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Tax scheme updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update tax scheme';
      res.status(message === 'Tax scheme not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // PUT /api/tax-schemes/:id/brackets — replace the full bracket set
  async setBrackets(req: Request, res: Response): Promise<void> {
    try {
      const brackets = req.body?.brackets;
      if (!Array.isArray(brackets)) {
        res.status(400).json(errorResponse('brackets must be an array'));
        return;
      }
      const row = await taxSchemeService.setBrackets(req.params.id as string, req.user!.workspaceId!, brackets, getDb(req));
      res.json({ success: true, message: 'Tax brackets updated', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update tax brackets');
    }
  }

  // DELETE /api/tax-schemes/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await taxSchemeService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Tax scheme deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete tax scheme';
      res.status(message === 'Tax scheme not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const taxSchemeController = new TaxSchemeController();
export default taxSchemeController;

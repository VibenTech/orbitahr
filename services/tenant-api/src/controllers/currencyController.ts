import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { currencyService } from '../services/currencyService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class CurrencyController {
  // GET /api/currencies
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await currencyService.list(getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'currencies.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load currencies')));
    }
  }

  // GET /api/currencies/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await currencyService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Currency not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'currencies.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load currency')));
    }
  }

  // POST /api/currencies
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await currencyService.create(
        {
          code: body.code,
          name: body.name,
          symbol: body.symbol,
          exchangeRate: body.exchangeRate !== undefined ? Number(body.exchangeRate) : undefined,
          isEnabled: typeof body.isEnabled === 'boolean' ? body.isEnabled : undefined,
        },
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Currency created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create currency');
    }
  }

  // PATCH/PUT /api/currencies/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await currencyService.update(req.params.id as string, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Currency updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update currency';
      res.status(message === 'Currency not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/currencies/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await currencyService.softDelete(id, getDb(req));
      res.json({ success: true, message: 'Currency deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete currency';
      res.status(message === 'Currency not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/currencies/bulk — { ids, action }
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      if (!['delete', 'archive', 'restore', 'enable', 'disable'].includes(action)) {
        res.status(400).json(errorResponse('action must be delete, archive, restore, enable or disable'));
        return;
      }
      const count = await currencyService.bulkAction(ids, action, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'currencies.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const currencyController = new CurrencyController();
export default currencyController;

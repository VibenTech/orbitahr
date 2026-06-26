import type { Request, Response } from 'express';
import { currencyService } from '../services/currencyService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

export class CurrencyController {
  getCurrencies = async (req: Request, res: Response): Promise<void> => {
    try {
      const enabledOnly = req.query.enabled === 'true';
      const result = await currencyService.list(enabledOnly, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateCurrency = async (req: Request, res: Response): Promise<void> => {
    try {
      const userRole = req.user?.role;
      if (userRole !== 'ADMIN') {
        res.status(403).json(errorResponse('Access denied. Only admins can manage currencies.'));
        return;
      }

      const result = await currencyService.update(
        req.params.id as string,
        { isEnabled: req.body.isEnabled, isDefault: req.body.isDefault },
        getDb(req),
      );
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}

export const currencyController = new CurrencyController();

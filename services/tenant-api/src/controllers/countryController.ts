import type { Request, Response } from 'express';
import { countryService } from '../services/countryService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class CountryController {
  // GET /api/countries
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await countryService.list(getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'countries.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load countries')));
    }
  }
}

const countryController = new CountryController();
export default countryController;

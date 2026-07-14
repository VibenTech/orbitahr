import type { Request, Response } from 'express';
import { cityService } from '../services/cityService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class CityController {
  // GET /api/cities?countryId=...
  async list(req: Request, res: Response): Promise<void> {
    try {
      const countryId = typeof req.query.countryId === 'string' ? req.query.countryId : undefined;
      const rows = await cityService.list(getDb(req), { countryId });
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'cities.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load cities')));
    }
  }
}

const cityController = new CityController();
export default cityController;

import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { AnalyticsService } from '../services/analyticsService';
import * as exportService from '../services/exportService';

const analyticsService = new AnalyticsService();

export class AnalyticsController {
  summary = async (req: Request, res: Response): Promise<void> => {
    try {
      const heatmapDays = req.query['heatmapDays'] ? parseInt(req.query['heatmapDays'] as string, 10) : undefined;
      const trendMonths = req.query['trendMonths'] ? parseInt(req.query['trendMonths'] as string, 10) : undefined;
      const payrollYear = req.query['payrollYear'] ? parseInt(req.query['payrollYear'] as string, 10) : undefined;
      const leaveYear = req.query['leaveYear'] ? parseInt(req.query['leaveYear'] as string, 10) : undefined;

      const result = await analyticsService.getDashboard(getDb(req), {
        heatmapDays,
        trendMonths,
        payrollYear,
        leaveYear,
      });
      if (!result.success || !result.data) {
        res.status(400).json(errorResponse(result.message));
        return;
      }
      res.json(successResponse(result.data, result.message));
    } catch (e) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  workforceUtilization = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await analyticsService.getWorkforceUtilization(getDb(req));
      if (!result.success) {
        res.status(400).json(errorResponse(result.message));
        return;
      }
      res.json(successResponse(result.data, result.message));
    } catch (e) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  exportReport = async (req: Request, res: Response): Promise<void> => {
    try {
      const format = req.query['format'] === 'pdf' ? 'pdf' : 'csv';
      await exportService.exportAnalyticsReport(format, res, getDb(req));
    } catch (e) {
      if (!res.headersSent) {
        res.status(500).json(errorResponse('Export failed'));
      }
    }
  };
}

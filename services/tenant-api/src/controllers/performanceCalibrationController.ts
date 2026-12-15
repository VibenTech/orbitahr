import { canSeeSubject, performanceViewer } from '../utils/performanceScope';
import type { Request, Response } from 'express';
import { performanceCalibrationService } from '../services/performanceCalibrationService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class PerformanceCalibrationController {
  // GET /api/performance-calibration?cycleId=
  async getBoard(req: Request, res: Response): Promise<void> {
    try {
      const cycleId = req.query.cycleId as string | undefined;
      if (!cycleId) {
        res.status(400).json(errorResponse('cycleId is required'));
        return;
      }
      const board = await performanceCalibrationService.getBoard(cycleId, req.user!.workspaceId!, getDb(req));
      const viewer = await performanceViewer(req);
      // Calibration is how managers and HR rate people (potential, private notes).
      // Below `all` scope nobody sees their own entry, and `own` scope sees no board.
      if (!viewer || viewer.scope.scope === 'own') {
        res.json({ success: true, data: { ...board, entries: [], departmentAverages: [] } });
        return;
      }
      const entries = board.entries.filter(
        (e) => canSeeSubject(viewer, e.employeeId) && (viewer.scope.scope === 'all' || e.employeeId !== req.user!.employeeId),
      );
      res.json({ success: true, data: { ...board, entries } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load calibration board';
      if (message === 'Cycle not found') {
        res.status(404).json(errorResponse(message));
        return;
      }
      logApiError(req, 'performanceCalibration.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load calibration board')));
    }
  }

  // PATCH /api/performance-calibration/:employeeId
  async setRating(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await performanceCalibrationService.setRating(
        req.params.employeeId as string,
        { cycleId: body.cycleId, performanceRating: body.performanceRating, potentialRating: body.potentialRating, notes: body.notes },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, message: 'Rating saved', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save rating';
      res.status(message.includes('not found') ? 404 : 400).json(errorResponse(message));
    }
  }
}

const performanceCalibrationController = new PerformanceCalibrationController();
export default performanceCalibrationController;

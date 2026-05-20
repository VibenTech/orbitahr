import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { EmployeeDocumentService, PerformanceReviewService } from '../services/hrExtendedService';

const documents = new EmployeeDocumentService();
const performance = new PerformanceReviewService();

export class DocumentsController {
  list = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.query['userId'] as string | undefined;
      const result = await documents.list(req.user!.userId, req.user!.role as string, userId, getDb(req));
      res.status(result.success ? 200 : 403).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  create = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, category, title, fileUrl, objectKey, mimeType, sizeBytes } = req.body;
      const result = await documents.create(
        req.user!.userId,
        req.user!.role as string,
        { userId, category, title, fileUrl, objectKey, mimeType, sizeBytes },
        getDb(req),
      );
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await documents.delete(req.user!.userId, req.user!.role as string, req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}

export class PerformanceReviewController {
  listScales = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.listScales(getDb(req));
    res.json(successResponse(r.data, r.message));
  };

  createScale = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.createScale(req.body, getDb(req));
    res.status(r.success ? 201 : 400).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  listCycles = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.listCycles(getDb(req));
    res.json(successResponse(r.data, r.message));
  };

  createCycle = async (req: Request, res: Response): Promise<void> => {
    const body = req.body;
    const r = await performance.createCycle(
      {
        ...body,
        startsAt: new Date(body.startsAt),
        endsAt: new Date(body.endsAt),
      },
      getDb(req),
    );
    res.status(r.success ? 201 : 400).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  updateCycle = async (req: Request, res: Response): Promise<void> => {
    const body = { ...req.body };
    if (body.startsAt) body.startsAt = new Date(body.startsAt);
    if (body.endsAt) body.endsAt = new Date(body.endsAt);
    const r = await performance.updateCycle(req.params['id'] as string, body, getDb(req));
    res.status(r.success ? 200 : 404).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  listGoals = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.listGoals(
      req.query['cycleId'] as string | undefined,
      req.query['userId'] as string | undefined,
      req.user!.userId,
      req.user!.role as string,
      getDb(req),
    );
    res.json(successResponse(r.data, r.message));
  };

  createGoal = async (req: Request, res: Response): Promise<void> => {
    const body = req.body;
    const r = await performance.createGoal(
      {
        ...body,
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      },
      req.user!.role as string,
      req.user!.userId,
      getDb(req),
    );
    res.status(r.success ? 201 : 400).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  updateGoal = async (req: Request, res: Response): Promise<void> => {
    const body = { ...req.body };
    if (body.dueDate !== undefined) body.dueDate = body.dueDate ? new Date(body.dueDate) : null;
    const r = await performance.updateGoal(
      req.params['id'] as string,
      body,
      req.user!.userId,
      req.user!.role as string,
      getDb(req),
    );
    if (!r.success) {
      const forbidden = r.message === 'You can only update your own goals unless you are HR or Admin';
      res.status(forbidden ? 403 : 404).json(errorResponse(r.message ?? 'Not found'));
      return;
    }
    res.status(200).json(successResponse(r.data, r.message));
  };

  deleteGoal = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.deleteGoal(
      req.params['id'] as string,
      req.user!.userId,
      req.user!.role as string,
      getDb(req),
    );
    if (!r.success) {
      const forbidden = r.message === 'You can only delete your own goals';
      res.status(forbidden ? 403 : 404).json(errorResponse(r.message ?? 'Not found'));
      return;
    }
    res.status(200).json(successResponse(null, r.message));
  };

  listMyAssignments = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.listMyAssignments(
      req.user!.userId,
      req.query['cycleId'] as string | undefined,
      getDb(req),
    );
    res.json(successResponse(r.data, r.message));
  };

  createAssignment = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.createAssignment(req.body, getDb(req));
    res.status(r.success ? 201 : 400).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  nominatePeer = async (req: Request, res: Response): Promise<void> => {
    const { cycleId, reviewerUserId } = req.body as { cycleId: string; reviewerUserId: string };
    const subjectUserId = req.user!.userId;
    const db = getDb(req);

    const cycle = await (db as any).performanceCycle.findUnique({ where: { id: cycleId }, select: { id: true, status: true } });
    if (!cycle || cycle.status !== 'ACTIVE') {
      res.status(400).json(errorResponse('Cycle not found or not active'));
      return;
    }

    const r = await performance.createAssignment({ cycleId, subjectUserId, reviewerUserId, relationship: 'PEER' }, db);
    res.status(r.success ? 201 : 400).json(
      r.success ? successResponse(r.data, 'Peer nomination submitted') : errorResponse(r.message),
    );
  };

  seedAssignments = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.seedDefaultAssignments(
      req.params['cycleId'] as string,
      req.params['subjectUserId'] as string,
      getDb(req),
    );
    res.status(r.success ? 200 : 400).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  listCycleAssignments = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.listCycleAssignments(req.params['cycleId'] as string, getDb(req));
    res.json(successResponse(r.data, r.message));
  };

  getSubject360Summary = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.getSubject360Summary(
      req.params['cycleId'] as string,
      req.params['subjectUserId'] as string,
      req.user!.userId,
      req.user!.role as string,
      getDb(req),
    );
    res.status(r.success ? 200 : 403).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };

  submitResponse = async (req: Request, res: Response): Promise<void> => {
    const r = await performance.submitResponse(
      req.params['assignmentId'] as string,
      req.user!.userId,
      req.body,
      getDb(req),
    );
    res.status(r.success ? 200 : 400).json(
      r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
    );
  };
}

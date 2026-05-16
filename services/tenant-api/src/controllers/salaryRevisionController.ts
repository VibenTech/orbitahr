import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { salaryRevisionService } from '../services/salaryRevisionService';

export const createRevision = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { userId, previousSalary, newSalary, effectiveDate, reason } = req.body;
    const revisedById = (req as any).user.userId;
    if (!userId || previousSalary == null || newSalary == null || !effectiveDate) {
      res.status(400).json({
        success: false,
        message: 'userId, previousSalary, newSalary, and effectiveDate are required',
      });
      return;
    }
    const result = await salaryRevisionService.create(
      {
        userId,
        previousSalary: Number(previousSalary),
        newSalary: Number(newSalary),
        effectiveDate,
        reason,
        revisedById,
      },
      db,
    );
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const getRevisionsForUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const userId = req.params.userId as string;
    const result = await salaryRevisionService.listByUser(userId, db);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const getAllRevisions = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await salaryRevisionService.listAll(db);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

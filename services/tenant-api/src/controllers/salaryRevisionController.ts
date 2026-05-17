import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { publicServerErrorMessage } from '../utils/publicError';
import { salaryRevisionService } from '../services/salaryRevisionService';

export const createRevision = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { userId, previousSalary, newSalary, effectiveDate, reason } = req.body;
    const revisedById = req.user!.userId;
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
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to create revision') });
  }
};

export const getRevisionsForUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const userId = req.params.userId as string;
    const result = await salaryRevisionService.listByUser(userId, db);
    res.json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to fetch revisions') });
  }
};

export const getAllRevisions = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await salaryRevisionService.listAll(db);
    res.json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to fetch revisions') });
  }
};

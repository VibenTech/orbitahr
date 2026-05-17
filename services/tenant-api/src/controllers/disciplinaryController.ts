import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { publicServerErrorMessage } from '../utils/publicError';
import { disciplinaryService } from '../services/disciplinaryService';

export const createAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { userId, type, description, actionDate, status, notes } = req.body;
    const issuedById = req.user!.userId;
    if (!userId || !type || !description || !actionDate) {
      res.status(400).json({
        success: false,
        message: 'userId, type, description, and actionDate are required',
      });
      return;
    }
    const result = await disciplinaryService.create(
      { userId, type, description, actionDate, status, issuedById, notes },
      db,
    );
    res.status(201).json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to create disciplinary action') });
  }
};

export const listActions = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { userId, status, type } = req.query as {
      userId?: string;
      status?: string;
      type?: string;
    };
    const result = await disciplinaryService.listAll({ userId, status, type }, db);
    res.json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to list disciplinary actions') });
  }
};

export const getAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await disciplinaryService.getById(req.params.id as string, db);
    if (!result) {
      res.status(404).json({ success: false, message: 'Disciplinary action not found' });
      return;
    }
    res.json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to fetch disciplinary action') });
  }
};

export const updateAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { status, notes, resolvedAt } = req.body;
    const result = await disciplinaryService.update(req.params.id as string, { status, notes, resolvedAt }, db);
    res.json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to update disciplinary action') });
  }
};

export const deleteAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await disciplinaryService.delete(req.params.id as string, db);
    res.json(result);
  } catch (err: unknown) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Failed to delete disciplinary action') });
  }
};

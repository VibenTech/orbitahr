import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { publicHttpErrorMessage, publicServerErrorMessage } from '../utils/publicError';
import { disciplinaryService } from '../services/disciplinaryService';
import { errorResponse } from '../utils/response';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const DISCIPLINARY_READ_FIELD_MAP: Record<string, readonly string[]> = {
  case_id: ['caseId'],
  employee: ['employee'],
  type: ['type', 'description', 'notes', 'resolution'],
  severity: ['severity'],
  status: ['status'],
  investigator: ['investigatorId', 'investigator'],
};

const DISCIPLINARY_WRITE_FIELD_MAP: Record<string, readonly string[]> = {
  case_id: ['caseId'],
  employee: ['employeeId'],
  type: ['type', 'description', 'notes', 'resolution'],
  severity: ['severity'],
  status: ['status'],
  investigator: ['investigatorId', 'investigator'],
};

const DISCIPLINARY_READ_ALWAYS_KEEP = ['id', 'workspaceId', 'createdAt', 'updatedAt', 'employeeId', 'issuedBy', 'issuedByEmployeeId'];
const DISCIPLINARY_WRITE_ALWAYS_ALLOW = ['id', 'workspaceId', 'issuedByEmployeeId', 'userId', 'actionDate'];

export const createAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { userId, type, description, actionDate, status, notes } = req.body;
    const issuedById = req.user!.userId;
    if (!userId || !type || !description || !actionDate) {
      res.status(400).json(errorResponse('userId, type, description, and actionDate are required'));
      return;
    }
    const createRule = expandFieldRule(getFieldRule(req, 'disciplinary', 'create'), DISCIPLINARY_WRITE_FIELD_MAP);
    const violations = disallowedWriteFields(req.body ?? {}, createRule, DISCIPLINARY_WRITE_ALWAYS_ALLOW);
    if (violations.length > 0) {
      res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
      return;
    }
    const result = await disciplinaryService.create(
      { userId, type, description, actionDate, status, issuedById, notes },
      db,
    );
    const rule = expandFieldRule(getFieldRule(req, 'disciplinary', 'view'), DISCIPLINARY_READ_FIELD_MAP);
    res.status(201).json(filterFields(result.data, rule, DISCIPLINARY_READ_ALWAYS_KEEP));
  } catch (err: any) {
    const status = err.statusCode || 500;
    res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, 'Failed to create disciplinary action')));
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
    const rule = expandFieldRule(getFieldRule(req, 'disciplinary', 'view'), DISCIPLINARY_READ_FIELD_MAP);
    res.json(filterFields(result.data, rule, DISCIPLINARY_READ_ALWAYS_KEEP));
  } catch (err: any) {
    const status = err.statusCode || 500;
    res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, 'Failed to list disciplinary actions')));
  }
};

export const getAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await disciplinaryService.getById(req.params.id as string, db);
    if (!result) {
      res.status(404).json(errorResponse('Disciplinary action not found'));
      return;
    }
    const rule = expandFieldRule(getFieldRule(req, 'disciplinary', 'view'), DISCIPLINARY_READ_FIELD_MAP);
    res.json(filterFields(result.data, rule, DISCIPLINARY_READ_ALWAYS_KEEP));
  } catch (err: any) {
    const status = err.statusCode || 500;
    res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, 'Failed to fetch disciplinary action')));
  }
};

export const updateAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const editRule = expandFieldRule(getFieldRule(req, 'disciplinary', 'edit'), DISCIPLINARY_WRITE_FIELD_MAP);
    const violations = disallowedWriteFields(req.body ?? {}, editRule, DISCIPLINARY_WRITE_ALWAYS_ALLOW);
    if (violations.length > 0) {
      res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
      return;
    }
    const { status, notes, resolvedAt } = req.body;
    const result = await disciplinaryService.update(req.params.id as string, { status, notes, resolvedAt }, db);
    const rule = expandFieldRule(getFieldRule(req, 'disciplinary', 'view'), DISCIPLINARY_READ_FIELD_MAP);
    res.json(filterFields(result.data, rule, DISCIPLINARY_READ_ALWAYS_KEEP));
  } catch (err: any) {
    const status = err.statusCode || 500;
    res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, 'Failed to update disciplinary action')));
  }
};

export const deleteAction = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await disciplinaryService.delete(req.params.id as string, db);
    res.json(result);
  } catch (err: any) {
    const status = err.statusCode || 500;
    res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, 'Failed to delete disciplinary action')));
  }
};

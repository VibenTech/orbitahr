import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { EmployeeDocumentService } from '../services/hrExtendedService';

const documents = new EmployeeDocumentService();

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

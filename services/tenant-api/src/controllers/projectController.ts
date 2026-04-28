import type { Request, Response } from 'express';
import { ProjectService } from '../services/projectService';
import { getDb } from '../utils/getDb';

const projectService = new ProjectService();

export class ProjectController {
  getMyTasks = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 20;
      const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
      const db = getDb(req);

      const where: any = { users: { some: { userId } } };
      if (status) where.status = status;

      const skip = (page - 1) * limit;
      const [tasks, total] = await Promise.all([
        db.task.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            project: { select: { id: true, name: true } },
          },
        }),
        db.task.count({ where }),
      ]);

      res.json({
        success: true,
        message: 'Tasks retrieved successfully',
        data: tasks,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Internal server error' });
    }
  };

  createProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const createdById = req.user!.userId;
      const result = await projectService.createProject(req.body, createdById, getDb(req));
      res.status(result.success ? 201 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Internal server error' });
    }
  };

  getProjects = async (req: Request, res: Response): Promise<void> => {
    try {
      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 20;
      const filters = {
        search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
        status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
        departmentId: typeof req.query['departmentId'] === 'string' ? req.query['departmentId'] : undefined,
      };
      const result = await projectService.getProjects(page, limit, filters, getDb(req));
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Internal server error' });
    }
  };

  getProjectById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await projectService.getProjectById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Internal server error' });
    }
  };

  updateProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await projectService.updateProject(req.params['id'] as string, req.body, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Internal server error' });
    }
  };

  deleteProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await projectService.deleteProject(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Internal server error' });
    }
  };
}

import type { Request, Response } from 'express';
import { ProjectService } from '../services/projectService';
import { getDb } from '../utils/getDb';
import { publicServerErrorMessage } from '../utils/publicError';
import { hasPermission } from '../utils/hasPermission';

const projectService = new ProjectService();

// Re-use the SSE broadcast from taskController so column changes also push to Kanban clients
// We import lazily to avoid circular deps — the broadcast function is module-level in taskController
let _broadcastTaskUpdate: ((projectId: string, event: string, data: unknown) => void) | null = null;
export function setBroadcast(fn: (projectId: string, event: string, data: unknown) => void) {
  _broadcastTaskUpdate = fn;
}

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
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  createProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const createdById = req.user!.userId;
      const result = await projectService.createProject(req.body, createdById, getDb(req));
      res.status(result.success ? 201 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  getProjects = async (req: Request, res: Response): Promise<void> => {
    try {
      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 20;
      const role = req.user!.role;
      const filters = {
        search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
        status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
        departmentId: typeof req.query['departmentId'] === 'string' ? req.query['departmentId'] : undefined,
        // Users without projects:view permission only see projects they are members of
        userId: !hasPermission(req.user!, 'projects:view') ? req.user!.userId : undefined,
      };
      const result = await projectService.getProjects(page, limit, filters, getDb(req));
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  getProjectById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await projectService.getProjectById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  updateProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['id'] as string;
      const result = await projectService.updateProject(projectId, req.body, getDb(req));
      if (result.success) {
        _broadcastTaskUpdate?.(projectId, 'project_updated', result.data);
      }
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  // PATCH /api/projects/:id/kanban-columns
  // Saves the full ordered column array and broadcasts to all SSE clients on this project
  updateKanbanColumns = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['id'] as string;
      const { kanbanColumns } = req.body as { kanbanColumns: any[] };

      if (!Array.isArray(kanbanColumns)) {
        res.status(400).json({ success: false, message: 'kanbanColumns must be an array' });
        return;
      }

      const result = await projectService.updateProject(projectId, { kanbanColumns }, getDb(req));
      if (result.success) {
        _broadcastTaskUpdate?.(projectId, 'columns_updated', (result.data as any).kanbanColumns);
      }
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  // PATCH /api/projects/:id/task-priorities
  updateTaskPriorities = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['id'] as string;
      const { taskPriorities } = req.body as { taskPriorities: any[] };
      if (!Array.isArray(taskPriorities)) {
        res.status(400).json({ success: false, message: 'taskPriorities must be an array' });
        return;
      }
      const result = await projectService.updateProject(projectId, { taskPriorities }, getDb(req));
      if (result.success) {
        _broadcastTaskUpdate?.(projectId, 'priorities_updated', (result.data as any).taskPriorities);
      }
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  deleteProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await projectService.deleteProject(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  addProjectMember = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['id'] as string;
      const { userId, role } = req.body as { userId: string; role?: string };
      const result = await projectService.addProjectMember(projectId, { userId, role }, getDb(req));
      res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };

  removeProjectMember = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['id'] as string;
      const userId = req.params['userId'] as string;
      const result = await projectService.removeProjectMember(projectId, userId, getDb(req));
      res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
    }
  };
}

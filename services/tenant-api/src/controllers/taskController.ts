import type { Request, Response } from 'express';
import { TaskService } from '../services/taskService';
import { getDb } from '../utils/getDb';

const taskService = new TaskService();

// SSE clients per project: projectId -> Set of Response objects
const sseClients = new Map<string, Set<Response>>();

export function broadcastTaskUpdate(projectId: string, event: string, data: unknown) {
  const clients = sseClients.get(projectId);
  if (!clients) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    try {
      client.write(payload);
    } catch {
      clients.delete(client);
    }
  }
}

export class TaskController {
  private async requireProjectAccess(projectId: string, req: Request, res: Response): Promise<boolean> {
    const userId = req.user!.userId;
    const role = req.user!.role as string;
    if (role === 'ADMIN' || role === 'HR') return true;

    const db = getDb(req);
    const membership = await db.projectUser.findFirst({ where: { projectId, userId } });
    if (!membership) {
      res.status(403).json({ success: false, message: 'Access denied — not a member of this project' });
      return false;
    }
    return true;
  }

  private async getTaskProjectOrThrow(taskId: string, req: Request, res: Response): Promise<string | null> {
    const db = getDb(req);
    const task = await db.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return null;
    }
    return task.projectId;
  }

  // GET /api/tasks/project/:projectId
  getTasksByProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['projectId'] as string;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 1000;
      const result = await taskService.getTasksByProject(projectId, getDb(req), page, limit);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // GET /api/tasks/:id
  getTaskById = async (req: Request, res: Response): Promise<void> => {
    try {
      const taskId = req.params['id'] as string;
      const projectId = await this.getTaskProjectOrThrow(taskId, req, res);
      if (!projectId) return;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const result = await taskService.getTaskById(taskId, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // POST /api/tasks
  createTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.body.projectId;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const createdById = req.user!.userId;
      const role = req.user!.role as string;
      const result = await taskService.createTask(req.body, createdById, role, getDb(req));
      if (result.success) {
        broadcastTaskUpdate(projectId, 'task_created', result.data);
      }
      res.status(result.success ? 201 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // PUT /api/tasks/:id
  updateTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const taskId = req.params['id'] as string;
      const projectId = await this.getTaskProjectOrThrow(taskId, req, res);
      if (!projectId) return;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const userId = req.user!.userId;
      const role = req.user!.role as string;
      const result = await taskService.updateTask(
        taskId,
        req.body,
        userId,
        role,
        getDb(req),
      );
      if (result.success && result.data) {
        const task = result.data as any;
        broadcastTaskUpdate(task.projectId, 'task_updated', result.data);
      }
      
      if (!result.success && (result as any).code === 'CONFLICT') {
        res.status(409).json(result);
        return;
      }

      res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
      console.error('Update task error:', err);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // DELETE /api/tasks/:id
  deleteTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const taskId = req.params['id'] as string;
      const projectId = await this.getTaskProjectOrThrow(taskId, req, res);
      if (!projectId) return;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const db = getDb(req);
      const result = await taskService.deleteTask(taskId, db);
      if (result.success) {
        broadcastTaskUpdate(projectId, 'task_deleted', { id: taskId, projectId });
      }
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  bulkUpdateStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ids, status } = req.body as { ids: string[]; status: string };
      if (!Array.isArray(ids) || ids.length === 0 || !status) {
        res.status(400).json({ success: false, message: 'ids (non-empty array) and status are required' });
        return;
      }

      const db = getDb(req);
      const projects = await db.task.findMany({ where: { id: { in: ids } }, select: { projectId: true }, distinct: ['projectId'] });
      for (const p of projects) {
        if (!(await this.requireProjectAccess(p.projectId, req, res))) return;
      }

      const result = await taskService.bulkUpdateStatus(ids, status, db);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  bulkDelete = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ids } = req.body as { ids: string[] };
      if (!Array.isArray(ids) || ids.length === 0) {
        res.status(400).json({ success: false, message: 'ids must be a non-empty array' });
        return;
      }

      const db = getDb(req);
      const projects = await db.task.findMany({ where: { id: { in: ids } }, select: { projectId: true }, distinct: ['projectId'] });
      for (const p of projects) {
        if (!(await this.requireProjectAccess(p.projectId, req, res))) return;
      }

      const result = await taskService.bulkDelete(ids, db);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  bulkMoveTasks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ids, targetProjectId } = req.body as { ids: string[]; targetProjectId: string };
      if (!Array.isArray(ids) || ids.length === 0 || !targetProjectId) {
        res.status(400).json({ success: false, message: 'ids (non-empty array) and targetProjectId are required' });
        return;
      }

      const db = getDb(req);
      
      // Check access to source projects
      const sourceProjects = await db.task.findMany({ where: { id: { in: ids } }, select: { projectId: true }, distinct: ['projectId'] });
      for (const p of sourceProjects) {
        if (!(await this.requireProjectAccess(p.projectId, req, res))) return;
      }

      // Check access to target project
      if (!(await this.requireProjectAccess(targetProjectId, req, res))) return;

      const result = await taskService.bulkMoveTasks(ids, targetProjectId, db);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // POST /api/tasks/:id/comments
  addComment = async (req: Request, res: Response): Promise<void> => {
    try {
      const taskId = req.params['id'] as string;
      const projectId = await this.getTaskProjectOrThrow(taskId, req, res);
      if (!projectId) return;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const userId = req.user!.userId;
      const result = await taskService.addComment(
        taskId,
        userId,
        req.body.content,
        getDb(req),
      );
      if (result.success && result.data) {
        const payload = result.data as { projectId?: string };
        if (payload.projectId) {
          broadcastTaskUpdate(payload.projectId, 'comment_added', {
            taskId: taskId,
            comment: result.data,
          });
        }
      }
      res.status(result.success ? 201 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // DELETE /api/tasks/:id/comments/:commentId
  deleteComment = async (req: Request, res: Response): Promise<void> => {
    try {
      const taskId = req.params['id'] as string;
      const projectId = await this.getTaskProjectOrThrow(taskId, req, res);
      if (!projectId) return;
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      const userId = req.user!.userId;
      const result = await taskService.deleteComment(
        req.params['commentId'] as string,
        userId,
        getDb(req),
      );
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // GET /api/tasks/project/:projectId/stream  — SSE endpoint
  streamProjectTasks = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['projectId'] as string;
      
      // Auth check for SSE
      if (!(await this.requireProjectAccess(projectId, req, res))) return;

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering
      res.flushHeaders();

      // Register client
      if (!sseClients.has(projectId)) sseClients.set(projectId, new Set());
      sseClients.get(projectId)!.add(res);

      // Heartbeat every 25s to keep connection alive through proxies
      const heartbeat = setInterval(() => {
        try {
          res.write(': heartbeat\n\n');
        } catch {
          clearInterval(heartbeat);
        }
      }, 25000);

      req.on('close', () => {
        clearInterval(heartbeat);
        sseClients.get(projectId)?.delete(res);
      });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };
}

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
  // GET /api/tasks/project/:projectId
  getTasksByProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectId = req.params['projectId'] as string;
      const userId = req.user!.userId;
      const role = req.user!.role as string;

      // ADMIN and HR can see tasks in any project; others must be project members
      if (role !== 'ADMIN' && role !== 'HR') {
        const db = getDb(req);
        const membership = await db.projectUser.findFirst({ where: { projectId, userId } });
        if (!membership) {
          res.status(403).json({ success: false, message: 'Access denied — not a member of this project' });
          return;
        }
      }

      const result = await taskService.getTasksByProject(projectId, getDb(req));
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // GET /api/tasks/:id
  getTaskById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await taskService.getTaskById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // POST /api/tasks
  createTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const createdById = req.user!.userId;
      const result = await taskService.createTask(req.body, createdById, getDb(req));
      if (result.success) {
        broadcastTaskUpdate(req.body.projectId, 'task_created', result.data);
      }
      res.status(result.success ? 201 : 400).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // PUT /api/tasks/:id
  updateTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await taskService.updateTask(
        req.params['id'] as string,
        req.body,
        getDb(req),
      );
      if (result.success && result.data) {
        const task = result.data as any;
        broadcastTaskUpdate(task.projectId, 'task_updated', result.data);
      }
      res.status(result.success ? 200 : 404).json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // DELETE /api/tasks/:id
  deleteTask = async (req: Request, res: Response): Promise<void> => {
    try {
      // Fetch task first to get projectId for broadcast
      const db = getDb(req);
      const task = await db.task.findUnique({ where: { id: req.params['id'] as string } });
      const result = await taskService.deleteTask(req.params['id'] as string, db);
      if (result.success && task) {
        broadcastTaskUpdate(task.projectId, 'task_deleted', { id: task.id, projectId: task.projectId });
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
      const result = await taskService.bulkUpdateStatus(ids, status, getDb(req));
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
      const result = await taskService.bulkDelete(ids, getDb(req));
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };

  // POST /api/tasks/:id/comments
  addComment = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const result = await taskService.addComment(
        req.params['id'] as string,
        userId,
        req.body.content,
        getDb(req),
      );
      if (result.success && result.data) {
        const payload = result.data as { projectId?: string };
        if (payload.projectId) {
          broadcastTaskUpdate(payload.projectId, 'comment_added', {
            taskId: req.params['id'],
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
  streamProjectTasks = (req: Request, res: Response): void => {
    const projectId = req.params['projectId'] as string;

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
  };
}

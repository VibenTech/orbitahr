import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { parseListPagination, listPaginationMeta, LIST_MAX_PAGE_SIZE } from '../utils/pagination';
import { hasPermission } from '../utils/hasPermission';
import { emailService } from '../services/emailService';
import { isEmailNotificationEnabled } from '../services/emailPreferences';
import { NotificationService } from '../services/notificationService';
import { editableProjectIds, manageableProjects, visibleProjects } from '../utils/projectAccess';

const notificationService = new NotificationService();

const router = Router();
router.use(authenticateToken);

const STATUS_TO_COLUMN: Record<string, string> = {
  TODO: 'col-todo',
  IN_PROGRESS: 'col-progress',
  IN_REVIEW: 'col-review',
  COMPLETED: 'col-done',
  CANCELLED: 'col-done',
};
const COLUMN_TO_STATUS: Record<string, string> = {
  'col-todo': 'TODO',
  'col-progress': 'IN_PROGRESS',
  'col-review': 'IN_REVIEW',
  'col-done': 'COMPLETED',
};

function commentShape(c: any) {
  return {
    id: c.id,
    taskId: c.taskId,
    userId: c.authorEmployeeId,
    authorName: c.author ? `${c.author.firstName} ${c.author.lastName}` : null,
    authorAvatar: c.author?.avatarUrl ?? null,
    content: c.content,
    createdAt: c.createdAt?.toISOString?.() ?? c.createdAt,
  };
}

function transformTask(row: any): any {
  return {
    id: row.id,
    projectId: row.projectId,
    parentTaskId: row.parentTaskId,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    columnId: row.columnId ?? STATUS_TO_COLUMN[row.status] ?? 'col-todo',
    position: row.position,
    taskNumber: row.taskNumber,
    assigneeIds: row.assigneeIds ?? [],
    tags: row.tags ?? [],
    storyPoints: row.storyPoints,
    timeEstimate: row.timeEstimate,
    timeSpent: row.timeSpent,
    startDate: row.startDate?.toISOString?.()?.slice(0, 10) ?? null,
    dueDate: row.dueDate?.toISOString?.()?.slice(0, 10) ?? null,
    isComplete: row.isComplete,
    completedAt: row.completedAt?.toISOString?.() ?? null,
    createdById: row.createdByEmployeeId,
    subtasks: (row.subtasks ?? []).map(transformTask),
    comments: (row.comments ?? []).map(commentShape),
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
    deletedAt: row.deletedAt?.toISOString?.() ?? null,
  };
}

const commentInclude = {
  author: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
};
const taskInclude = {
  subtasks: {
    where: { deletedAt: null },
    orderBy: { position: 'asc' as const },
    include: { comments: { where: { deletedAt: null }, include: commentInclude } },
  },
  comments: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' as const }, include: commentInclude },
};

const TASK_STATUSES = Object.keys(STATUS_TO_COLUMN);

/** What someone assigned to a task may change without `projects:edit`. */
const ASSIGNEE_FIELDS = ['status', 'columnId', 'position', 'isComplete', 'timeSpent'];

function isAssignee(req: Request, task: { assigneeIds?: string[] }): boolean {
  return !!req.user!.employeeId && (task.assigneeIds ?? []).includes(req.user!.employeeId);
}

/** What's wrong with the details entered, or null. */
async function taskProblem(input: any, workspaceId: string, db: any, alreadyAssigned: string[] = []): Promise<string | null> {
  if (input.title !== undefined && !String(input.title ?? '').trim()) return 'title is required';
  if (input.status !== undefined && !TASK_STATUSES.includes(input.status)) return `Status must be one of: ${TASK_STATUSES.join(', ')}`;
  if (input.priority !== undefined && !['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(input.priority)) return 'Priority must be one of: LOW, MEDIUM, HIGH, URGENT';
  for (const [field, label] of [['storyPoints', 'Story points'], ['timeEstimate', 'Estimate'], ['timeSpent', 'Time spent']]) {
    if (input[field!] != null && !(Number.isInteger(Number(input[field!])) && Number(input[field!]) >= 0)) return `${label} must be a whole number, zero or more`;
  }
  const start = input.startDate ? new Date(input.startDate) : null;
  const due = input.dueDate ? new Date(input.dueDate) : null;
  if ((start && Number.isNaN(start.getTime())) || (due && Number.isNaN(due.getTime()))) return 'Enter a valid date';
  if (start && due && due < start) return 'The due date cannot be before the start date';
  if (Array.isArray(input.assigneeIds) && input.assigneeIds.length) {
    const ids = [...new Set(input.assigneeIds)];
    if ((await db.employee.count({ where: { id: { in: ids }, workspaceId, deletedAt: null } })) !== ids.length) return 'One of the chosen assignees is not an employee here';
    const added = ids.filter((id) => !alreadyAssigned.includes(id as string));
    if (await db.employee.count({ where: { id: { in: added }, workspaceId, status: 'TERMINATED' } })) return 'One of the chosen assignees has left the company';
  }
  return null;
}

/** In-app notice to the employees who have a login; never fails the request. */
async function notifyPeople(employeeIds: (string | null)[], title: string, message: string, workspaceId: string, db: any): Promise<void> {
  try {
    const ids = [...new Set(employeeIds.filter((id): id is string => !!id))];
    if (!ids.length) return;
    const people = await db.employee.findMany({ where: { id: { in: ids }, workspaceId, deletedAt: null, userId: { not: null } }, select: { userId: true } });
    await Promise.all(people.map((person: any) => notificationService.create(person.userId, title, message, db)));
  } catch {
    // The task itself is saved; a missed notice is not worth an error.
  }
}

/** Generate a per-project task number like PR-12. */
async function generateTaskNumber(db: any, workspaceId: string, projectId: string): Promise<string> {
  const project = await db.project.findFirst({ where: { id: projectId, workspaceId }, select: { name: true } });
  const prefix = (project?.name ?? 'TSK').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'TS';
  const count = await db.task.count({ where: { workspaceId, projectId } });
  return `${prefix}-${count + 1}`;
}

// GET /api/tasks — flat list of top-level tasks (subtasks nested)
router.get(
  '/',
  requirePermission('projects:view'),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: LIST_MAX_PAGE_SIZE }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { projectId, status } = req.query as Record<string, string | undefined>;
      const where: any = { workspaceId: req.user!.workspaceId!, deletedAt: null, parentTaskId: null, project: { deletedAt: null, ...(await visibleProjects(req)) } };
      if (projectId) where.projectId = projectId;
      if (status) where.status = status;
      const { page, limit, skip, take } = parseListPagination(req.query);
      const [total, rows] = await Promise.all([
        (db as any).task.count({ where }),
        (db as any).task.findMany({
          where,
          // `id` tiebreaker makes the sort a total order so multi-page
          // assembly on the client can't drop/duplicate rows with equal keys.
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
          include: taskInclude,
          skip,
          take,
        }),
      ]);
      res.json(successResponse(rows.map(transformTask), 'Tasks', listPaginationMeta(page, limit, total)));
    } catch (err) {
      logApiError(req, 'tasks.GET_list', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// GET /api/tasks/:id
router.get(
  '/:id',
  requirePermission('projects:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const row = await (db as any).task.findFirst({
        where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: null, project: { deletedAt: null, ...(await visibleProjects(req)) } },
        include: taskInclude,
      });
      if (!row) { res.status(404).json(errorResponse('Task not found')); return; }
      res.json(successResponse(transformTask(row), 'Task'));
    } catch (err) {
      logApiError(req, 'tasks.GET_one', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/tasks
router.post(
  '/',
  requirePermission('projects:edit'),
  body('title').notEmpty().withMessage('title is required'),
  body('projectId').notEmpty().withMessage('Choose a project'),
  body('assigneeIds').optional().isArray(),
  body('tags').optional().isArray(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const createdByEmployeeId = req.user!.employeeId ?? null;
      const {
        title, description, projectId, parentTaskId, status = 'TODO', priority = 'MEDIUM',
        columnId, position, assigneeIds = [], tags = [], storyPoints, timeEstimate,
        timeSpent, startDate, dueDate, taskNumber,
      } = req.body;

      const project = await (db as any).project.findFirst({ where: { id: projectId, workspaceId, deletedAt: null, ...(await manageableProjects(req, 'edit')) }, select: { id: true } });
      if (!project) { res.status(404).json(errorResponse('Project not found')); return; }
      if (parentTaskId && !(await (db as any).task.findFirst({ where: { id: parentTaskId, projectId, workspaceId, deletedAt: null }, select: { id: true } }))) {
        res.status(404).json(errorResponse('Parent task not found'));
        return;
      }
      const problem = await taskProblem(req.body, workspaceId, db);
      if (problem) { res.status(400).json(errorResponse(problem)); return; }

      const resolvedColumn = columnId ?? STATUS_TO_COLUMN[status] ?? 'col-todo';
      const num = taskNumber ?? await generateTaskNumber(db, workspaceId, projectId);

      const row = await (db as any).task.create({
        data: {
          workspaceId,
          projectId,
          parentTaskId: parentTaskId ?? null,
          title,
          description: description ?? null,
          status,
          priority,
          columnId: resolvedColumn,
          position: position != null ? Number(position) : 0,
          taskNumber: num,
          assigneeIds: Array.isArray(assigneeIds) ? assigneeIds : [],
          tags: Array.isArray(tags) ? tags : [],
          storyPoints: storyPoints != null ? Number(storyPoints) : null,
          timeEstimate: timeEstimate != null ? Number(timeEstimate) : null,
          timeSpent: timeSpent != null ? Number(timeSpent) : null,
          startDate: startDate ? new Date(startDate) : null,
          dueDate: dueDate ? new Date(dueDate) : null,
          isComplete: status === 'COMPLETED',
          completedAt: status === 'COMPLETED' ? new Date() : null,
          createdByEmployeeId,
        },
        include: taskInclude,
      });
      if (Array.isArray(assigneeIds) && assigneeIds.length > 0) {
        void notifyPeople(assigneeIds.filter((id: string) => id !== createdByEmployeeId), 'Task assigned', `You have been assigned "${title}".`, workspaceId, db);
        void (async () => {
          if (!(await isEmailNotificationEnabled(db, 'task_assigned'))) return;
          const [projectRow, assignees] = await Promise.all([
            (db as any).project.findFirst({ where: { id: projectId, workspaceId }, select: { name: true } }),
            (db as any).employee.findMany({ where: { id: { in: assigneeIds }, workspaceId, deletedAt: null }, select: { email: true, firstName: true } }),
          ]);
          await Promise.all(assignees.filter((person: any) => person.email).map((person: any) =>
            emailService.sendTaskAssigned(person.email, person.firstName, title, projectRow?.name ?? 'Project', dueDate ? new Date(dueDate).toDateString() : undefined, db).catch(() => null),
          ));
        })().catch(() => null);
      }
      res.status(201).json(successResponse(transformTask(row), 'Task created'));
    } catch (err) {
      logApiError(req, 'tasks.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// PATCH/PUT /api/tasks/:id
const updateTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    // Workspace check lives on the existence guard; the update-by-id below is
    // safe only because this findFirst proves the row is in the caller's workspace.
    const existing = await (db as any).task.findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null, project: { deletedAt: null, ...(await visibleProjects(req)) } },
    });
    if (!existing) { res.status(404).json(errorResponse('Task not found')); return; }

    // Whoever runs the project changes anything; the people doing the task only report progress on it.
    const runsProject = (await editableProjectIds(req, db, [existing.projectId])).has(existing.projectId);
    if (!runsProject) {
      if (!isAssignee(req, existing)) {
        res.status(403).json(errorResponse('Only the people assigned to this task can update it'));
        return;
      }
      if (Object.keys(req.body ?? {}).some((field) => !ASSIGNEE_FIELDS.includes(field))) {
        res.status(403).json(errorResponse('You can update the progress of this task, not its details'));
        return;
      }
    }
    const problem = await taskProblem({ startDate: existing.startDate, dueDate: existing.dueDate, ...req.body }, req.user!.workspaceId!, db, existing.assigneeIds ?? []);
    if (problem) { res.status(400).json(errorResponse(problem)); return; }

    const {
      title, description, status, priority, columnId, position, assigneeIds, tags,
      storyPoints, timeEstimate, timeSpent, startDate, dueDate, isComplete,
    } = req.body;
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (description !== undefined) data.description = description;
    if (priority !== undefined) data.priority = priority;
    if (assigneeIds !== undefined) data.assigneeIds = Array.isArray(assigneeIds) ? assigneeIds : [];
    if (tags !== undefined) data.tags = Array.isArray(tags) ? tags : [];
    if (storyPoints !== undefined) data.storyPoints = storyPoints != null ? Number(storyPoints) : null;
    if (timeEstimate !== undefined) data.timeEstimate = timeEstimate != null ? Number(timeEstimate) : null;
    if (timeSpent !== undefined) data.timeSpent = timeSpent != null ? Number(timeSpent) : null;
    if (startDate !== undefined) data.startDate = startDate ? new Date(startDate) : null;
    if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;
    if (position !== undefined) data.position = Number(position);

    // Column move implies status change (and vice versa)
    if (columnId !== undefined) {
      data.columnId = columnId;
      if (status === undefined && COLUMN_TO_STATUS[columnId]) data.status = COLUMN_TO_STATUS[columnId];
    }
    if (status !== undefined) {
      data.status = status;
      if (columnId === undefined && STATUS_TO_COLUMN[status]) data.columnId = STATUS_TO_COLUMN[status];
    }

    const effectiveStatus = data.status ?? existing.status;
    if (isComplete !== undefined) {
      data.isComplete = Boolean(isComplete);
      data.completedAt = isComplete ? new Date() : null;
      if (isComplete && data.status === undefined) { data.status = 'COMPLETED'; data.columnId = 'col-done'; }
    } else if (effectiveStatus === 'COMPLETED' && !existing.isComplete) {
      data.isComplete = true;
      data.completedAt = new Date();
    } else if (effectiveStatus !== 'COMPLETED' && existing.isComplete) {
      data.isComplete = false;
      data.completedAt = null;
    }

    const row = await (db as any).task.update({ where: { id }, data, include: taskInclude });
    if (Array.isArray(data.assigneeIds)) {
      const previousIds = new Set(Array.isArray(existing.assigneeIds) ? existing.assigneeIds : []);
      const newlyAssignedIds = data.assigneeIds.filter((assigneeId: string) => !previousIds.has(assigneeId));
      if (newlyAssignedIds.length > 0) {
        void notifyPeople(newlyAssignedIds.filter((assigneeId: string) => assigneeId !== req.user!.employeeId), 'Task assigned', `You have been assigned "${row.title}".`, req.user!.workspaceId!, db);
        void (async () => {
          if (!(await isEmailNotificationEnabled(db, 'task_assigned'))) return;
          const [projectRow, assignees] = await Promise.all([
            (db as any).project.findFirst({ where: { id: existing.projectId, workspaceId: req.user!.workspaceId! }, select: { name: true } }),
            (db as any).employee.findMany({ where: { id: { in: newlyAssignedIds }, workspaceId: req.user!.workspaceId!, deletedAt: null }, select: { email: true, firstName: true } }),
          ]);
          await Promise.all(assignees.filter((person: any) => person.email).map((person: any) =>
            emailService.sendTaskAssigned(person.email, person.firstName, data.title ?? existing.title, projectRow?.name ?? 'Project', (data.dueDate ?? existing.dueDate)?.toString(), db).catch(() => null),
          ));
        })().catch(() => null);
      }
    }
    res.json(successResponse(transformTask(row), 'Task updated'));
  } catch (err) {
    logApiError(req, 'tasks.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requireAnyPermission(['projects:edit', 'projects:view']), param('id').notEmpty(), validateRequest, updateTask);
router.put('/:id', requireAnyPermission(['projects:edit', 'projects:view']), param('id').notEmpty(), validateRequest, updateTask);

// DELETE /api/tasks/:id — soft delete (cascade subtasks)
router.delete(
  '/:id',
  requirePermission('projects:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const workspaceId = req.user!.workspaceId!;
      const existing = await (db as any).task.findFirst({
        where: { id, workspaceId, deletedAt: null, project: await manageableProjects(req, 'edit') },
      });
      if (!existing) { res.status(404).json(errorResponse('Task not found')); return; }
      const now = new Date();
      await (db as any).task.updateMany({
        where: { workspaceId, OR: [{ id }, { parentTaskId: id }] },
        data: { deletedAt: now },
      });
      res.json(successResponse(null, 'Task deleted'));
    } catch (err) {
      logApiError(req, 'tasks.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/tasks/:id/comments
router.post(
  '/:id/comments',
  requireAnyPermission(['projects:edit', 'projects:view']),
  param('id').notEmpty(),
  body('content').isString().trim().notEmpty().withMessage('content is required'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const taskId = String(req.params['id']);
      const authorEmployeeId = req.user!.employeeId ?? null;
      const task = await (db as any).task.findFirst({
        where: { id: taskId, workspaceId: req.user!.workspaceId!, deletedAt: null, project: { deletedAt: null, ...(await visibleProjects(req)) } },
        select: { id: true, title: true, projectId: true, assigneeIds: true, createdByEmployeeId: true, project: { select: { members: { select: { employeeId: true } } } } },
      });
      if (!task) { res.status(404).json(errorResponse('Task not found')); return; }
      const onProject = isAssignee(req, task) || task.project.members.some((member: any) => member.employeeId === req.user!.employeeId);
      if (!onProject && !(await editableProjectIds(req, db, [task.projectId])).has(task.projectId)) {
        res.status(403).json(errorResponse('Only people on this project can comment'));
        return;
      }
      const c = await (db as any).taskComment.create({
        data: { taskId, authorEmployeeId, content: req.body.content },
        include: commentInclude,
      });
      // Everyone in the conversation hears about a reply: assignees, the creator and earlier commenters.
      const earlier = await (db as any).taskComment.findMany({
        where: { taskId, deletedAt: null, authorEmployeeId: { not: null } },
        select: { authorEmployeeId: true },
        distinct: ['authorEmployeeId'],
      });
      const audience = [...new Set<string>([
        ...task.assigneeIds,
        task.createdByEmployeeId,
        ...earlier.map((e: { authorEmployeeId: string }) => e.authorEmployeeId),
      ].filter((id): id is string => !!id && id !== authorEmployeeId))];
      void notifyPeople(audience, 'New comment', `${commentShape(c).authorName ?? 'Someone'} commented on "${task.title}".`, req.user!.workspaceId!, db);
      res.status(201).json(successResponse(commentShape(c), 'Comment added'));
    } catch (err) {
      logApiError(req, 'tasks.addComment', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// DELETE /api/tasks/:id/comments/:commentId
router.delete(
  '/:id/comments/:commentId',
  requireAnyPermission(['projects:edit', 'projects:view']),
  param('commentId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const commentId = String(req.params['commentId']);
      // TaskComment carries no workspaceId of its own — scope it through its task.
      const existing = await (db as any).taskComment.findFirst({
        where: {
          id: commentId,
          deletedAt: null,
          taskId: String(req.params['id']),
          task: { workspaceId: req.user!.workspaceId!, project: await visibleProjects(req) },
        },
      });
      if (!existing) { res.status(404).json(errorResponse('Comment not found')); return; }
      const isOwner = existing.authorEmployeeId != null && existing.authorEmployeeId === req.user!.employeeId;
      const canModerate = req.user!.isSuperAdmin || hasPermission(req.user!, 'projects:delete');
      if (!isOwner && !canModerate) {
        res.status(403).json(errorResponse('Not permitted to delete this comment'));
        return;
      }
      await (db as any).taskComment.update({ where: { id: commentId }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Comment deleted'));
    } catch (err) {
      logApiError(req, 'tasks.deleteComment', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;

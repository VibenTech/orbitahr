import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { editableProjectIds, manageableProjects, visibleProjects } from '../utils/projectAccess';
import { getDb } from '../utils/getDb';
import type { PrismaClient } from '@prisma/tenant-client';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';
import { parseListPagination, listPaginationMeta, LIST_MAX_PAGE_SIZE } from '../utils/pagination';
import { emailService } from '../services/emailService';
import { isEmailNotificationEnabled } from '../services/emailPreferences';
import { NotificationService } from '../services/notificationService';

const notificationService = new NotificationService();

const router = Router();
router.use(authenticateToken);

/* Field-level read policy — maps the Role Builder's catalog field ids (rbac.ts)
   to the wire keys transformProject returns. `budget` is the sensitive one. */
const PROJECTS_READ_MAP: Record<string, readonly string[]> = {
  name: ['name'],
  client: ['client'],
  owner: ['owner'],
  status: ['status'],
  progress: ['progress'],
  start_date: ['startDate'],
  due_date: ['dueDate', 'endDate'],
  budget: ['budget'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const PROJECTS_READ_ALWAYS_KEEP = [
  'id', 'description', 'spaceId', 'priority', 'kanbanColumns', 'taskPriorities',
  'ownerEmployeeId', 'createdById', 'createdByEmployeeId', 'members', 'memberIds',
  'taskCount', 'canEdit', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

const PROJECT_STATUSES = ['ON_TRACK', 'AT_RISK', 'DELAYED', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

/** A message naming the fields the caller's role may not set, or null. */
function blockedFields(req: Request, action: 'create' | 'edit'): string | null {
  const rule = expandFieldRule(getFieldRule(req, 'projects', action), PROJECTS_READ_MAP);
  const blocked = disallowedWriteFields(req.body ?? {}, rule, PROJECTS_READ_ALWAYS_KEEP);
  return blocked.length ? `Not permitted to edit: ${blocked.join(', ')}` : null;
}

const DEFAULT_KANBAN_COLUMNS = [
  { id: 'col-todo', label: 'To Do', color: 'secondary' },
  { id: 'col-progress', label: 'In Progress', color: 'primary' },
  { id: 'col-review', label: 'In Review', color: 'warning' },
  { id: 'col-done', label: 'Done', color: 'success' },
];

const employeeSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  jobTitle: true,
  department: { select: { name: true } },
};

function memberShape(m: any) {
  return {
    id: m.id,
    employeeId: m.employeeId,
    roleInProject: m.roleInProject,
    name: m.employee ? `${m.employee.firstName} ${m.employee.lastName}` : null,
    avatarUrl: m.employee?.avatarUrl ?? null,
    jobTitle: m.employee?.jobTitle ?? null,
    department: m.employee?.department?.name ?? null,
  };
}

/** The project as the board needs it: without `canEdit` a just-created one shows no edit controls. */
async function withCanEdit(req: Request, db: PrismaClient, row: any) {
  const rule = expandFieldRule(getFieldRule(req, 'projects', 'view'), PROJECTS_READ_MAP);
  return filterFields(
    { ...transformProject(row), canEdit: (await editableProjectIds(req, db, [row.id])).has(row.id) },
    rule,
    PROJECTS_READ_ALWAYS_KEEP,
  );
}

function transformProject(row: any) {
  const members = (row.members ?? []).map(memberShape);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    spaceId: row.spaceId,
    client: row.client,
    status: row.status,
    progress: row.progress,
    priority: row.priority,
    budget: row.budget,
    startDate: row.startDate?.toISOString?.()?.slice(0, 10) ?? row.startDate ?? null,
    dueDate: row.dueDate?.toISOString?.()?.slice(0, 10) ?? null,
    endDate: row.dueDate?.toISOString?.()?.slice(0, 10) ?? null,
    kanbanColumns: row.kanbanColumns ?? DEFAULT_KANBAN_COLUMNS,
    taskPriorities: row.taskPriorities ?? null,
    ownerEmployeeId: row.ownerEmployeeId,
    createdById: row.createdByEmployeeId,
    createdByEmployeeId: row.createdByEmployeeId,
    owner: row.owner ? `${row.owner.firstName} ${row.owner.lastName}` : null,
    members,
    memberIds: members.map((m: any) => m.employeeId),
    taskCount: row._count?.tasks ?? undefined,
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
    deletedAt: row.deletedAt?.toISOString?.() ?? null,
  };
}

/** What's wrong with the details entered, or null. */
function projectProblem(input: any): string | null {
  if (input.name !== undefined && !String(input.name ?? '').trim()) return 'name is required';
  if (input.budget != null && !(Number.isInteger(Number(input.budget)) && Number(input.budget) >= 0)) return 'Budget must be a whole number, zero or more';
  if (input.status !== undefined && !PROJECT_STATUSES.includes(input.status)) return `Status must be one of: ${PROJECT_STATUSES.join(', ')}`;
  if (input.priority !== undefined && !PRIORITIES.includes(input.priority)) return `Priority must be one of: ${PRIORITIES.join(', ')}`;
  if (input.progress !== undefined && !(Number.isInteger(Number(input.progress)) && Number(input.progress) >= 0 && Number(input.progress) <= 100)) return 'Progress must be from 0 to 100';
  const start = input.startDate ? new Date(input.startDate) : null;
  const due = input.dueDate ? new Date(input.dueDate) : null;
  if ((start && Number.isNaN(start.getTime())) || (due && Number.isNaN(due.getTime()))) return 'Enter a valid date';
  if (start && due && due < start) return 'The due date cannot be before the start date';
  return null;
}

async function spaceExists(db: any, id: string, workspaceId: string): Promise<boolean> {
  return !!(await db.space.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } }));
}

const projectInclude = {
  owner: { select: employeeSelect },
  members: { include: { employee: { select: employeeSelect } } },
  _count: { select: { tasks: true } },
};

// GET /api/projects — flat list
router.get(
  '/',
  requirePermission('projects:view'),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: LIST_MAX_PAGE_SIZE }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { spaceId } = req.query as Record<string, string | undefined>;
      const where: any = { workspaceId: req.user!.workspaceId!, deletedAt: null, ...(await visibleProjects(req)) };
      if (spaceId) where.spaceId = spaceId;
      const { page, limit, skip, take } = parseListPagination(req.query);
      const [total, rows] = await Promise.all([
        (db as any).project.count({ where }),
        (db as any).project.findMany({
          where,
          // `id` tiebreaker makes createdAt-desc a total order for stable
          // multi-page assembly on the client.
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: projectInclude,
          skip,
          take,
        }),
      ]);
      const editable = await editableProjectIds(req, db, rows.map((row: any) => row.id));
      const rule = expandFieldRule(getFieldRule(req, 'projects', 'view'), PROJECTS_READ_MAP);
      res.json(
        successResponse(
          filterFields(rows.map((row: any) => ({ ...transformProject(row), canEdit: editable.has(row.id) })), rule, PROJECTS_READ_ALWAYS_KEEP),
          'Projects',
          listPaginationMeta(page, limit, total),
        ),
      );
    } catch (err) {
      logApiError(req, 'projects.GET_list', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// GET /api/projects/:id
router.get(
  '/:id',
  requirePermission('projects:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const row = await (db as any).project.findFirst({
        where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: null, ...(await visibleProjects(req)) },
        include: projectInclude,
      });
      if (!row) { res.status(404).json(errorResponse('Project not found')); return; }
      const rule = expandFieldRule(getFieldRule(req, 'projects', 'view'), PROJECTS_READ_MAP);
      res.json(successResponse(filterFields({ ...transformProject(row), canEdit: (await editableProjectIds(req, db, [row.id])).has(row.id) }, rule, PROJECTS_READ_ALWAYS_KEEP), 'Project'));
    } catch (err) {
      logApiError(req, 'projects.GET_one', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/projects
router.post(
  '/',
  requirePermission('projects:create'),
  body('name').notEmpty().withMessage('name is required'),
  body('spaceId').optional().isString(),
  body('memberIds').optional().isArray(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const createdByEmployeeId = req.user!.employeeId ?? null;
      const {
        name, description, spaceId, client, status, priority = 'MEDIUM',
        startDate, dueDate, budget, memberIds = [], kanbanColumns,
      } = req.body;

      const blocked = blockedFields(req, 'create');
      if (blocked) { res.status(403).json(errorResponse(blocked)); return; }
      const problem = projectProblem(req.body);
      if (problem) { res.status(400).json(errorResponse(problem)); return; }

      // Build member set — always include creator
      const memberSet = new Set<string>(Array.isArray(memberIds) ? memberIds : []);
      if (createdByEmployeeId) memberSet.add(createdByEmployeeId);

      const known = await (db as any).employee.count({ where: { id: { in: [...memberSet] }, workspaceId, deletedAt: null, status: { not: 'TERMINATED' } } });
      if (known !== memberSet.size) { res.status(400).json(errorResponse('One of the chosen members does not work here')); return; }
      if (spaceId && !(await spaceExists(db, spaceId, workspaceId))) {
        res.status(404).json(errorResponse('Space not found'));
        return;
      }

      const row = await (db as any).project.create({
        data: {
          workspaceId,
          name,
          description: description ?? null,
          spaceId: spaceId ?? null,
          client: client ?? null,
          status: status ?? 'ON_TRACK',
          priority,
          budget: budget != null ? Number(budget) : null,
          startDate: startDate ? new Date(startDate) : new Date(),
          dueDate: dueDate ? new Date(dueDate) : null,
          kanbanColumns: kanbanColumns ?? DEFAULT_KANBAN_COLUMNS,
          ownerEmployeeId: createdByEmployeeId,
          createdByEmployeeId,
          members: {
            create: [...memberSet].map((eid) => ({
              employeeId: eid,
              roleInProject: eid === createdByEmployeeId ? 'owner' : 'member',
            })),
          },
        },
        include: projectInclude,
      });
      const invitedMemberIds = [...memberSet].filter((employeeId) => employeeId !== createdByEmployeeId);
      if (invitedMemberIds.length > 0) {
        void (async () => {
          const people = await (db as any).employee.findMany({ where: { id: { in: invitedMemberIds }, workspaceId, userId: { not: null } }, select: { userId: true } });
          await Promise.all(people.map((person: any) => notificationService.create(person.userId, 'Added to project', `You have been added to the project "${name}".`, db).catch(() => null)));
          if (!(await isEmailNotificationEnabled(db, 'project_member_added'))) return;
          const recipients = await (db as any).employee.findMany({
            where: { id: { in: invitedMemberIds }, workspaceId, deletedAt: null },
            select: { email: true, firstName: true },
          });
          await Promise.all(recipients.filter((person: any) => person.email).map((person: any) =>
            emailService.sendProjectAdded(person.email, person.firstName, name, 'MEMBER', db).catch(() => null),
          ));
        })().catch(() => null);
      }
      res.status(201).json(successResponse(await withCanEdit(req, db, row), 'Project created'));
    } catch (err) {
      logApiError(req, 'projects.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// PATCH/PUT /api/projects/:id
const updateProject = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    // Workspace check lives on the existence guard; the update-by-id below is
    // safe only because this findFirst proves the row is in the caller's workspace.
    const existing = await (db as any).project.findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null, ...(await manageableProjects(req, 'edit')) },
    });
    if (!existing) { res.status(404).json(errorResponse('Project not found')); return; }

    const { name, description, spaceId, client, status, priority, progress, budget, startDate, dueDate, kanbanColumns, taskPriorities, ownerEmployeeId } = req.body;
    const blocked = blockedFields(req, 'edit');
    if (blocked) { res.status(403).json(errorResponse(blocked)); return; }
    const problem = projectProblem({ startDate: existing.startDate, dueDate: existing.dueDate, ...req.body });
    if (problem) { res.status(400).json(errorResponse(problem)); return; }
    if (spaceId && !(await spaceExists(db, spaceId, req.user!.workspaceId!))) { res.status(404).json(errorResponse('Space not found')); return; }
    const newOwner = ownerEmployeeId !== undefined && ownerEmployeeId !== existing.ownerEmployeeId;
    if (newOwner) {
      const owner = await (db as any).projectMember.findFirst({
        where: { projectId: id, employeeId: String(ownerEmployeeId), employee: { deletedAt: null, status: { not: 'TERMINATED' } } },
      });
      if (!owner) { res.status(400).json(errorResponse('Add this person to the project before making them its owner')); return; }
    }

    const data: any = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (spaceId !== undefined) data.spaceId = spaceId || null;
    if (client !== undefined) data.client = client;
    if (status !== undefined) data.status = status;
    if (priority !== undefined) data.priority = priority;
    if (progress !== undefined) data.progress = Number(progress);
    if (budget !== undefined) data.budget = budget != null ? Number(budget) : null;
    if (startDate !== undefined) data.startDate = startDate ? new Date(startDate) : existing.startDate;
    if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;
    if (kanbanColumns !== undefined) data.kanbanColumns = kanbanColumns;
    if (taskPriorities !== undefined) data.taskPriorities = taskPriorities;

    if (newOwner) {
      data.ownerEmployeeId = ownerEmployeeId;
      // The old owner stays on the project as a member.
      await db.$transaction([
        db.projectMember.updateMany({ where: { projectId: id, roleInProject: { equals: 'owner', mode: 'insensitive' } }, data: { roleInProject: 'member' } }),
        db.projectMember.updateMany({ where: { projectId: id, employeeId: ownerEmployeeId }, data: { roleInProject: 'owner' } }),
        db.project.update({ where: { id }, data: { ownerEmployeeId } }),
      ]);
    }
    const row = await (db as any).project.update({ where: { id }, data, include: projectInclude });
    if (newOwner && ownerEmployeeId !== req.user!.employeeId) {
      const person = await db.employee.findFirst({ where: { id: ownerEmployeeId }, select: { userId: true } });
      if (person?.userId) void notificationService.create(person.userId, 'Project owner', `You are now the owner of the project "${row.name}".`, db).catch(() => null);
    }
    res.json(successResponse(await withCanEdit(req, db, row), 'Project updated'));
  } catch (err) {
    logApiError(req, 'projects.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('projects:edit'), param('id').notEmpty(), validateRequest, updateProject);
router.put('/:id', requirePermission('projects:edit'), param('id').notEmpty(), validateRequest, updateProject);

// PATCH /api/projects/:id/kanban-columns
router.patch(
  '/:id/kanban-columns',
  requirePermission('projects:edit'),
  param('id').notEmpty(),
  body('kanbanColumns').isArray().withMessage('kanbanColumns must be an array'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).project.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null, ...(await manageableProjects(req, 'edit')) },
      });
      if (!existing) { res.status(404).json(errorResponse('Project not found')); return; }
      const row = await (db as any).project.update({
        where: { id }, data: { kanbanColumns: req.body.kanbanColumns }, include: projectInclude,
      });
      res.json(successResponse(await withCanEdit(req, db, row), 'Columns updated'));
    } catch (err) {
      logApiError(req, 'projects.kanban', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/projects/:id/members — invite/add member
router.post(
  '/:id/members',
  requirePermission('projects:edit'),
  param('id').notEmpty(),
  body('employeeId').notEmpty().withMessage('Choose an employee'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const projectId = String(req.params['id']);
      const workspaceId = req.user!.workspaceId!;
      const { employeeId, roleInProject = 'member' } = req.body;

      const project = await (db as any).project.findFirst({
        where: { id: projectId, workspaceId, deletedAt: null, ...(await manageableProjects(req, 'edit')) },
      });
      if (!project) { res.status(404).json(errorResponse('Project not found')); return; }

      const employee = await (db as any).employee.findFirst({
        where: { id: employeeId, workspaceId, deletedAt: null }, select: { id: true, status: true },
      });
      if (!employee) { res.status(404).json(errorResponse('Employee not found')); return; }
      if (employee.status === 'TERMINATED') { res.status(400).json(errorResponse('This employee has left the company')); return; }

      const existing = await (db as any).projectMember.findUnique({
        where: { projectId_employeeId: { projectId, employeeId } },
      });
      if (existing) { res.status(409).json(errorResponse('Already a member')); return; }

      await (db as any).projectMember.create({ data: { projectId, employeeId, roleInProject } });

      const row = await (db as any).project.findFirst({
        where: { id: projectId, workspaceId }, include: projectInclude,
      });
      void (async () => {
        const recipient = await (db as any).employee.findFirst({
          where: { id: employeeId, workspaceId, deletedAt: null },
          select: { email: true, firstName: true, userId: true },
        });
        // In-app notice always; email only when the workspace has it enabled.
        if (recipient?.userId) {
          await notificationService
            .create(recipient.userId, 'Added to project', `You have been added to the project "${project.name}".`, db)
            .catch(() => null);
        }
        if (!(await isEmailNotificationEnabled(db, 'project_member_added'))) return;
        if (recipient?.email) await emailService.sendProjectAdded(recipient.email, recipient.firstName, project.name, roleInProject, db).catch(() => null);
      })().catch(() => null);
      res.status(201).json(successResponse(await withCanEdit(req, db, row), 'Member added'));
    } catch (err) {
      logApiError(req, 'projects.addMember', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// DELETE /api/projects/:id/members/:employeeId
router.delete(
  '/:id/members/:employeeId',
  requirePermission('projects:edit'),
  param('id').notEmpty(),
  param('employeeId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const projectId = String(req.params['id']);
      const employeeId = String(req.params['employeeId']);
      const workspaceId = req.user!.workspaceId!;

      // ProjectMember is keyed by (projectId, employeeId) alone, so without this
      // guard a caller could remove members from another workspace's project.
      const project = await (db as any).project.findFirst({
        where: { id: projectId, workspaceId, deletedAt: null, ...(await manageableProjects(req, 'edit')) }, select: { id: true },
      });
      if (!project) { res.status(404).json(errorResponse('Project not found')); return; }

      const existing = await (db as any).projectMember.findUnique({
        where: { projectId_employeeId: { projectId, employeeId } },
      });
      if (!existing) { res.status(404).json(errorResponse('Member not found')); return; }
      // A project must always keep an owner — the service had this rule, the
      // live route did not, so the last owner could be removed.
      if (String(existing.roleInProject).toLowerCase() === 'owner') {
        const owners = await (db as any).projectMember.count({
          where: { projectId, roleInProject: { equals: 'owner', mode: 'insensitive' } },
        });
        if (owners <= 1) {
          res.status(400).json(errorResponse('Cannot remove the only project owner. Please transfer ownership to another member first.'));
          return;
        }
      }
      await (db as any).projectMember.delete({
        where: { projectId_employeeId: { projectId, employeeId } },
      });
      const row = await (db as any).project.findFirst({
        where: { id: projectId, workspaceId }, include: projectInclude,
      });
      res.json(successResponse(await withCanEdit(req, db, row), 'Member removed'));
    } catch (err) {
      logApiError(req, 'projects.removeMember', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// DELETE /api/projects/:id — soft delete
router.delete(
  '/:id',
  requirePermission('projects:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).project.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null, ...(await manageableProjects(req, 'delete')) },
      });
      if (!existing) { res.status(404).json(errorResponse('Project not found')); return; }
      await (db as any).project.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Project deleted'));
    } catch (err) {
      logApiError(req, 'projects.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;

import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const router = Router();
router.use(authenticateToken);

/* Field-level read policy — maps the Role Builder's catalog field ids (rbac.ts)
   to the wire keys transformProgram returns. No sensitive fields, but wiring
   filtering lets an admin's field exclusions take effect. */
const WELLNESS_READ_MAP: Record<string, readonly string[]> = {
  program_name: ['name', 'title'],
  type: ['type', 'category'],
  participants: ['participants'],
  score: ['score'],
  status: ['status'],
};
// Structural keys the UI needs regardless of field restrictions.
const WELLNESS_READ_ALWAYS_KEEP = [
  'id', 'description', 'startDate', 'endDate', 'durationWeeks', 'isActive',
  'createdAt', 'updatedAt', 'deletedAt',
] as const;

const VALID_TYPES = ['physical', 'mental', 'nutrition', 'sleep', 'fitness', 'social', 'financial'];
const VALID_STATUSES = ['ACTIVE', 'PAUSED', 'ENDED'];
const VALID_PARTICIPATION_STATUSES = ['ENROLLED', 'COMPLETED', 'DROPPED', 'WAITLIST'];

const employeeSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  department: { select: { name: true } },
};

/** Transform a WellnessProgram row + aggregates → frontend shape */
function transformProgram(row: any) {
  const participantCount = row._count?.participations ?? row.participations?.length ?? 0;
  const avgScore = row.participations?.length > 0
    ? row.participations.reduce((s: number, p: any) => s + (parseFloat(p.score) || 0), 0) / row.participations.length
    : 0;

  return {
    id: row.id,
    name: row.name,
    title: row.name,
    type: row.type,
    category: row.type,
    description: row.description,
    startDate: row.startDate?.toISOString?.()?.slice(0, 10) ?? null,
    endDate: row.endDate?.toISOString?.()?.slice(0, 10) ?? computeEndDate(row.startDate, row.durationWeeks),
    durationWeeks: row.durationWeeks,
    isActive: row.isActive,
    status: row.status?.toLowerCase() ?? 'active',
    participants: participantCount,
    score: parseFloat(avgScore.toFixed(1)),
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
    deletedAt: row.deletedAt?.toISOString?.() ?? null,
  };
}

function computeEndDate(startDate: Date | null, durationWeeks: number): string | null {
  if (!startDate) return null;
  const end = new Date(startDate);
  end.setDate(end.getDate() + durationWeeks * 7);
  return end.toISOString().slice(0, 10);
}

function transformParticipation(row: any) {
  return {
    id: row.id,
    wellnessProgramId: row.wellnessProgramId,
    programName: row.wellnessProgram?.name ?? null,
    programType: row.wellnessProgram?.type ?? null,
    employeeId: row.employeeId,
    employeeName: row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : null,
    department: row.employee?.department?.name ?? null,
    employee: row.employee ?? null,
    score: parseFloat(row.score) || 0,
    streak: row.streak ?? 0,
    participationStatus: row.participationStatus ?? 'ENROLLED',
    lastActivity: row.lastActivity?.toISOString?.() ?? null,
    joinedAt: row.joinedAt?.toISOString?.() ?? null,
    updatedAt: row.updatedAt?.toISOString?.() ?? null,
  };
}

// ── GET /api/wellness — flat list for CRUD service ──────────────────────────

router.get(
  '/',
  requirePermission('wellness:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { status, type } = req.query as Record<string, string | undefined>;

      const where: any = { workspaceId: req.user!.workspaceId!, deletedAt: null };
      if (status) where.status = status.toUpperCase();
      if (type) where.type = type;

      const rows = await (db as any).wellnessProgram.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          participations: { select: { score: true } },
          _count: { select: { participations: { where: { participationStatus: { not: 'DROPPED' } } } } },
        },
      });

      const rule = expandFieldRule(getFieldRule(req, 'wellness', 'view'), WELLNESS_READ_MAP);
      res.json(successResponse(filterFields(rows.map(transformProgram), rule, WELLNESS_READ_ALWAYS_KEEP), 'Wellness programs'));
    } catch (err) {
      logApiError(req, 'wellness.GET_list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── GET /api/wellness/stats ─────────────────────────────────────────────────

router.get(
  '/stats',
  requirePermission('wellness:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);

      const [activeCount, totalParticipations, topStreakRow, avgScoreAgg] = await Promise.all([
        (db as any).wellnessProgram.count({ where: { workspaceId: req.user!.workspaceId!, deletedAt: null, isActive: true } }),
        (db as any).wellnessParticipation.count({ where: { participationStatus: { not: 'DROPPED' }, wellnessProgram: { workspaceId: req.user!.workspaceId! } } }),
        (db as any).wellnessParticipation.findFirst({ where: { wellnessProgram: { workspaceId: req.user!.workspaceId! } }, orderBy: { streak: 'desc' }, select: { streak: true, employee: { select: { department: { select: { name: true } } } } } }),
        (db as any).wellnessParticipation.aggregate({ where: { wellnessProgram: { workspaceId: req.user!.workspaceId! } }, _avg: { score: true } }),
      ]);

      res.json(successResponse({
        activePrograms: activeCount,
        totalParticipants: totalParticipations,
        avgScore: parseFloat((avgScoreAgg._avg?.score ?? 0).toFixed(1)),
        topStreak: topStreakRow?.streak ?? 0,
        topStreakDept: topStreakRow?.employee?.department?.name ?? null,
      }, 'Wellness stats'));
    } catch (err) {
      logApiError(req, 'wellness.GET_stats', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── GET /api/wellness/participation — all participations (HR view) ──────────

router.get(
  '/participation',
  requirePermission('wellness:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { programId } = req.query as Record<string, string | undefined>;

      const where: any = { wellnessProgram: { workspaceId: req.user!.workspaceId! } };
      if (programId) where.wellnessProgramId = programId;

      const rows = await (db as any).wellnessParticipation.findMany({
        where,
        orderBy: { streak: 'desc' },
        include: {
          employee: { select: employeeSelect },
          wellnessProgram: { select: { name: true, type: true } },
        },
      });

      res.json(successResponse(rows.map(transformParticipation), 'Wellness participation'));
    } catch (err) {
      logApiError(req, 'wellness.GET_participation', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── GET /api/wellness/:id/leaderboard — top participants for a program ──────

router.get(
  '/:id/leaderboard',
  requirePermission('wellness:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);

      const rows = await (db as any).wellnessParticipation.findMany({
        where: { wellnessProgramId: id, wellnessProgram: { workspaceId: req.user!.workspaceId! } },
        orderBy: { score: 'desc' },
        take: 10,
        include: { employee: { select: employeeSelect } },
      });

      const leaderboard = rows.map((r: any, i: number) => ({
        rank: i + 1,
        employeeId: r.employeeId,
        name: r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : '—',
        avatarUrl: r.employee?.avatarUrl ?? null,
        score: parseFloat(r.score) || 0,
        streak: r.streak,
        participationStatus: r.participationStatus,
      }));

      res.json(successResponse(leaderboard, 'Program leaderboard'));
    } catch (err) {
      logApiError(req, 'wellness.GET_leaderboard', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── GET /api/wellness/:id — single program ──────────────────────────────────

router.get(
  '/:id',
  requirePermission('wellness:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const row = await (db as any).wellnessProgram.findFirst({
        where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: null },
        include: {
          participations: { select: { score: true } },
          _count: { select: { participations: { where: { participationStatus: { not: 'DROPPED' } } } } },
        },
      });
      if (!row) {
        res.status(404).json(errorResponse('Program not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'wellness', 'view'), WELLNESS_READ_MAP);
      res.json(successResponse(filterFields(transformProgram(row), rule, WELLNESS_READ_ALWAYS_KEEP), 'Wellness program'));
    } catch (err) {
      logApiError(req, 'wellness.GET_one', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── POST /api/wellness — create program ─────────────────────────────────────

router.post(
  '/',
  requirePermission('wellness:create'),
  body('name').notEmpty().withMessage('name is required'),
  body('type').isIn(VALID_TYPES).withMessage(`type must be one of: ${VALID_TYPES.join(', ')}`),
  body('startDate').notEmpty().withMessage('Start date is required'),
  body('durationWeeks').optional().isInt({ min: 1 }),
  body('description').optional().trim(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { name, type, description, startDate, endDate, durationWeeks = 4 } = req.body;

      const row = await (db as any).wellnessProgram.create({
        data: {
          workspaceId,
          name,
          type,
          description: description ?? null,
          startDate: new Date(startDate),
          endDate: endDate ? new Date(endDate) : null,
          durationWeeks: Number(durationWeeks),
          isActive: true,
          status: 'ACTIVE',
        },
        include: {
          participations: { select: { score: true } },
          _count: { select: { participations: { where: { participationStatus: { not: 'DROPPED' } } } } },
        },
      });

      res.status(201).json(successResponse(transformProgram(row), 'Wellness program created'));
    } catch (err) {
      logApiError(req, 'wellness.POST_create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── PUT /api/wellness/:id — update program ───────────────────────────────────

const updateProgramValidators = [
  param('id').notEmpty(),
  body('status').optional().isIn(VALID_STATUSES),
  body('type').optional().isIn(VALID_TYPES),
  body('durationWeeks').optional().isInt({ min: 1 }),
  validateRequest,
];

const updateProgram = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).wellnessProgram.findFirst({ where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null } });
      if (!existing) {
        res.status(404).json(errorResponse('Program not found'));
        return;
      }

      const { name, type, description, startDate, endDate, durationWeeks, isActive, status, archivedAt } = req.body;
      const data: any = {};
      if (name !== undefined) data.name = name;
      if (type !== undefined) data.type = type;
      if (description !== undefined) data.description = description;
      if (startDate !== undefined) data.startDate = new Date(startDate);
      if (endDate !== undefined) data.endDate = endDate ? new Date(endDate) : null;
      if (durationWeeks !== undefined) data.durationWeeks = Number(durationWeeks);
      if (isActive !== undefined) data.isActive = Boolean(isActive);
      if (status !== undefined) data.status = status;
      if (typeof archivedAt === 'string') data.deletedAt = new Date(); // row menu "Archive"

      const row = await (db as any).wellnessProgram.update({
        where: { id },
        data,
        include: {
          participations: { select: { score: true } },
          _count: { select: { participations: { where: { participationStatus: { not: 'DROPPED' } } } } },
        },
      });

      res.json(successResponse(transformProgram(row), 'Wellness program updated'));
    } catch (err) {
      logApiError(req, 'wellness.PUT_update', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
};
router.patch('/:id', requirePermission('wellness:edit'), ...updateProgramValidators, updateProgram);
router.put('/:id', requirePermission('wellness:edit'), ...updateProgramValidators, updateProgram);

// ── DELETE /api/wellness/:id — soft delete ───────────────────────────────────

router.delete(
  '/:id',
  requirePermission('wellness:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).wellnessProgram.findFirst({ where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null } });
      if (!existing) {
        res.status(404).json(errorResponse('Program not found'));
        return;
      }
      await (db as any).wellnessProgram.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Program deleted'));
    } catch (err) {
      logApiError(req, 'wellness.DELETE', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── POST /api/wellness/:id/enroll — employee self-enroll ─────────────────────

router.post(
  '/:id/enroll',
  requirePermission('wellness:create'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const programId = String(req.params['id']);
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.status(400).json(errorResponse('You need an employee profile to enroll'));
        return;
      }

      const program = await (db as any).wellnessProgram.findFirst({
        where: { id: programId, workspaceId: req.user!.workspaceId!, isActive: true, deletedAt: null },
      });
      if (!program) {
        res.status(404).json(errorResponse('Program not found or inactive'));
        return;
      }

      const row = await (db as any).wellnessParticipation.upsert({
        where: { wellnessProgramId_employeeId: { wellnessProgramId: programId, employeeId } },
        create: {
          wellnessProgramId: programId,
          employeeId,
          participationStatus: 'ENROLLED',
          lastActivity: new Date(),
        },
        update: { participationStatus: 'ENROLLED', lastActivity: new Date() },
        include: { wellnessProgram: { select: { name: true, type: true } }, employee: { select: employeeSelect } },
      });

      res.status(201).json(successResponse(transformParticipation(row), 'Enrolled successfully'));
    } catch (err) {
      logApiError(req, 'wellness.POST_enroll', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── PUT /api/wellness/participation/:id — update participation ───────────────

router.put(
  '/participation/:participationId',
  requirePermission('wellness:edit'),
  param('participationId').notEmpty(),
  body('participationStatus').optional().isIn(VALID_PARTICIPATION_STATUSES),
  body('score').optional().isFloat({ min: 0, max: 10 }),
  body('streak').optional().isInt({ min: 0 }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['participationId']);
      const existing = await (db as any).wellnessParticipation.findFirst({ where: { id, wellnessProgram: { workspaceId: req.user!.workspaceId! } } });
      if (!existing) {
        res.status(404).json(errorResponse('Participation record not found'));
        return;
      }

      const { participationStatus, score, streak } = req.body;
      const data: any = { lastActivity: new Date() };
      if (participationStatus !== undefined) data.participationStatus = participationStatus;
      if (score !== undefined) data.score = parseFloat(score);
      if (streak !== undefined) data.streak = Number(streak);

      const row = await (db as any).wellnessParticipation.update({
        where: { id },
        data,
        include: { wellnessProgram: { select: { name: true, type: true } }, employee: { select: employeeSelect } },
      });

      res.json(successResponse(transformParticipation(row), 'Participation updated'));
    } catch (err) {
      logApiError(req, 'wellness.PUT_participation', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;

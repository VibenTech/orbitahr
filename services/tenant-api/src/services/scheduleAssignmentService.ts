import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { assertStillEmployed } from '../utils/activeEmployee';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';

/* ────────────────────────────────────────────────────────────────────
   ScheduleAssignment service — assigns a Schedule (shift definition) to
   an employee for a date range. Workspace scoping flows through the
   schedule relation (ScheduleAssignment itself has no workspaceId).
──────────────────────────────────────────────────────────────────── */

const ASSIGNMENT_INCLUDE = {
  schedule: { select: { id: true, name: true, startTime: true, endTime: true, color: true, workspaceId: true } },
  employee: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.ScheduleAssignmentInclude;

type AssignmentWithRelations = Prisma.ScheduleAssignmentGetPayload<{ include: typeof ASSIGNMENT_INCLUDE }>;

export interface ScheduleAssignmentRow {
  id: string;
  scheduleId: string;
  scheduleName: string;
  startTime: string;
  endTime: string;
  color: string;
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
}

function toRow(a: AssignmentWithRelations): ScheduleAssignmentRow {
  return {
    id: a.id,
    scheduleId: a.scheduleId,
    scheduleName: a.schedule.name,
    startTime: a.schedule.startTime,
    endTime: a.schedule.endTime,
    color: a.schedule.color,
    employeeId: a.employeeId,
    employeeName: `${a.employee.firstName} ${a.employee.lastName}`.trim(),
    startDate: a.startDate.toISOString(),
    endDate: a.endDate?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

export interface ScheduleAssignmentListFilters {
  scheduleId?: string;
  employeeId?: string;
}

export interface CreateScheduleAssignmentInput {
  scheduleId: string;
  employeeId: string;
  startDate?: string;
  endDate?: string;
}

/** An assignment that ends before it starts covers no day, so it would silently never apply. */
function assertDateOrder(startDate: Date, endDate?: Date | null): void {
  if (endDate && endDate < startDate) throw new Error('End date must be on or after the start date');
}

export class ScheduleAssignmentService {
  async list(filters: ScheduleAssignmentListFilters, workspaceId: string, db: PrismaClient): Promise<ScheduleAssignmentRow[]> {
    const where: Prisma.ScheduleAssignmentWhereInput = { schedule: { workspaceId, deletedAt: null } };
    if (filters.scheduleId) where.scheduleId = filters.scheduleId;
    if (filters.employeeId) where.employeeId = filters.employeeId;
    const rows = await db.scheduleAssignment.findMany({ where, include: ASSIGNMENT_INCLUDE, orderBy: { startDate: 'desc' }, take: 500 });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<ScheduleAssignmentRow | null> {
    const a = await db.scheduleAssignment.findFirst({ where: { id, schedule: { workspaceId } }, include: ASSIGNMENT_INCLUDE });
    return a ? toRow(a) : null;
  }

  async create(input: CreateScheduleAssignmentInput, workspaceId: string, db: PrismaClient): Promise<ScheduleAssignmentRow> {
    if (!input.scheduleId) throw new Error('Shift is required');
    if (!input.employeeId) throw new Error('Employee is required');
    const schedule = await db.schedule.findFirst({ where: { id: input.scheduleId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!schedule) throw new Error('Shift not found');
    await assertStillEmployed(input.employeeId, workspaceId, db);

    const startDate = startOfUtcDay(input.startDate ?? new Date());
    const endDate = input.endDate ? startOfUtcDay(input.endDate) : undefined;
    assertDateOrder(startDate, endDate);

    const assignment = await db.scheduleAssignment.create({
      data: { scheduleId: input.scheduleId, employeeId: input.employeeId, startDate, endDate },
      include: ASSIGNMENT_INCLUDE,
    });
    return toRow(assignment);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<ScheduleAssignmentRow> {
    const existing = await db.scheduleAssignment.findFirst({
      where: { id, schedule: { workspaceId } },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!existing) throw new Error('Assignment not found');

    // Row menu "Archive": take them off the shift from today. Days already worked stay on record.
    if (typeof patch.archivedAt === 'string') {
      const yesterday = new Date(calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db)).getTime() - 86_400_000);
      if (existing.startDate > yesterday) {
        return toRow(await db.scheduleAssignment.delete({ where: { id }, include: ASSIGNMENT_INCLUDE }));
      }
      const endDate = existing.endDate && existing.endDate < yesterday ? existing.endDate : yesterday;
      return toRow(await db.scheduleAssignment.update({ where: { id }, data: { endDate }, include: ASSIGNMENT_INCLUDE }));
    }

    const startDate = typeof patch.startDate === 'string' ? startOfUtcDay(patch.startDate) : existing.startDate;
    const endDate = patch.endDate !== undefined ? (patch.endDate ? startOfUtcDay(patch.endDate as string) : null) : existing.endDate;
    assertDateOrder(startDate, endDate);
    const data: Prisma.ScheduleAssignmentUpdateInput = { startDate, endDate };

    const assignment = await db.scheduleAssignment.update({ where: { id }, data, include: ASSIGNMENT_INCLUDE });
    return toRow(assignment);
  }

  async remove(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.scheduleAssignment.findFirst({ where: { id, schedule: { workspaceId } }, select: { id: true } });
    if (!existing) throw new Error('Assignment not found');
    await db.scheduleAssignment.delete({ where: { id } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') return 0;
    const res = await db.scheduleAssignment.deleteMany({ where: { id: { in: ids }, schedule: { workspaceId } } });
    return res.count;
  }
}

export const scheduleAssignmentService = new ScheduleAssignmentService();

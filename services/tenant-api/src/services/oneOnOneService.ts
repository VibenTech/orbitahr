import type { Prisma, PrismaClient, OneOnOneStatus } from '@prisma/tenant-client';
import { NotificationService } from './notificationService';
import { calendarDay, clockTime, getWorkspaceTimezone, scheduledInstant } from '../utils/workspaceTime';

const notificationService = new NotificationService();

/* ────────────────────────────────────────────────────────────────────
   One-on-one meeting service — a 1:1 between a manager (organizer) and one
   of their reports (attendee). Scoped to workspaceId; visibility is limited
   to meetings the caller is a party to (organizer OR attendee) unless the
   caller is given a broader scope by the controller.
──────────────────────────────────────────────────────────────────── */

const ONE_ON_ONE_INCLUDE = {
  organizer: { select: { id: true, firstName: true, lastName: true, jobTitle: true, avatarUrl: true } },
  attendee: { select: { id: true, firstName: true, lastName: true, jobTitle: true, avatarUrl: true } },
} satisfies Prisma.OneOnOneMeetingInclude;

type OneOnOneWithRelations = Prisma.OneOnOneMeetingGetPayload<{ include: typeof ONE_ON_ONE_INCLUDE }>;

function fullName(p: { firstName: string; lastName: string }): string {
  return `${p.firstName} ${p.lastName}`.trim();
}

export interface OneOnOneRow {
  id: string;
  organizerId: string;
  organizerName: string;
  organizerRole: string | null;
  attendeeId: string;
  attendeeName: string;
  attendeeRole: string | null;
  attendeeAvatarUrl: string | null;
  scheduledAt: string;
  date: string;
  time: string;
  durationMinutes: number;
  location: string | null;
  meetingLink: string | null;
  agenda: string | null;
  notes: string | null;
  status: OneOnOneStatus;
  createdAt: string;
  updatedAt: string;
}

function toRow(m: OneOnOneWithRelations, timezone: string): OneOnOneRow {
  return {
    id: m.id,
    organizerId: m.organizerId,
    organizerName: fullName(m.organizer),
    organizerRole: m.organizer?.jobTitle ?? null,
    attendeeId: m.attendeeId,
    attendeeName: fullName(m.attendee),
    attendeeRole: m.attendee.jobTitle ?? null,
    attendeeAvatarUrl: m.attendee.avatarUrl ?? null,
    scheduledAt: m.scheduledAt.toISOString(),
    // What the form edits: the day and time on this workspace's clock.
    date: calendarDay(m.scheduledAt, timezone).toISOString().slice(0, 10),
    time: clockTime(m.scheduledAt, timezone),
    durationMinutes: m.durationMinutes,
    location: m.location,
    meetingLink: m.meetingLink,
    agenda: m.agenda,
    notes: m.notes,
    status: m.status,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function normalizeStatus(input: unknown): OneOnOneStatus | undefined {
  if (typeof input !== 'string' || !input.trim()) return undefined;
  const upper = input.trim().toUpperCase();
  if (['SCHEDULED', 'COMPLETED', 'CANCELLED'].includes(upper)) return upper as OneOnOneStatus;
  return undefined;
}

function whenText(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: timezone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(instant);
}

export interface OneOnOneListFilters {
  status?: string;
  attendeeId?: string;
  /** only meetings at or after now */
  upcoming?: boolean;
}

export interface CreateOneOnOneInput {
  attendeeId: string;
  scheduledAt?: string;
  date?: string;
  time?: string;
  durationMinutes?: number;
  location?: string;
  meetingLink?: string;
  agenda?: string;
  notes?: string;
}

function sanitizeUrl(url?: string | null): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    throw new Error('Invalid meeting link URL protocol');
  }
  return trimmed;
}

export class OneOnOneService {
  async list(
    filters: OneOnOneListFilters,
    viewerEmployeeId: string | null,
    canSeeAll: boolean,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<OneOnOneRow[]> {
    const where: Prisma.OneOnOneMeetingWhereInput = { workspaceId, deletedAt: null };

    if (!canSeeAll) {
      const me = viewerEmployeeId ?? '__none__';
      where.OR = [{ organizerId: me }, { attendeeId: me }];
    }

    const status = normalizeStatus(filters.status);
    if (status) where.status = status;
    if (filters.attendeeId) where.attendeeId = filters.attendeeId;
    if (filters.upcoming) where.scheduledAt = { gte: new Date() };

    const rows = await db.oneOnOneMeeting.findMany({
      where,
      include: ONE_ON_ONE_INCLUDE,
      orderBy: { scheduledAt: filters.upcoming ? 'asc' : 'desc' },
      take: 500,
    });
    const timezone = await getWorkspaceTimezone(workspaceId, db);
    return rows.map((r) => {
      const row = toRow(r, timezone);
      // Non-parties (e.g. super-admin viewing org-wide list) see metadata but not private meeting notes
      if (!canSeeAll && r.organizerId !== viewerEmployeeId && r.attendeeId !== viewerEmployeeId) {
        row.notes = null;
      }
      return row;
    });
  }

  async getById(
    id: string,
    workspaceId: string,
    viewerEmployeeId: string | null,
    canSeeAll: boolean,
    db: PrismaClient,
  ): Promise<OneOnOneRow | null> {
    const m = await db.oneOnOneMeeting.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: ONE_ON_ONE_INCLUDE,
    });
    if (!m) return null;
    if (!canSeeAll && m.organizerId !== viewerEmployeeId && m.attendeeId !== viewerEmployeeId) return null;
    const row = toRow(m, await getWorkspaceTimezone(workspaceId, db));
    if (!canSeeAll && m.organizerId !== viewerEmployeeId && m.attendeeId !== viewerEmployeeId) {
      row.notes = null;
    }
    return row;
  }

  async create(
    input: CreateOneOnOneInput,
    organizerId: string | null,
    scope: 'own' | 'team' | 'department' | 'all' = 'all',
    workspaceId: string,
    db: PrismaClient,
  ): Promise<OneOnOneRow> {
    if (!organizerId) throw new Error('Your account is not linked to an employee record, so you cannot organize a 1:1.');
    if (!input.attendeeId?.trim()) throw new Error('An attendee is required');
    if (input.attendeeId === organizerId) throw new Error('You cannot schedule a 1:1 with yourself');

    if (!input.scheduledAt && !input.date) throw new Error('A valid date is required');
    const timezone = await getWorkspaceTimezone(workspaceId, db);
    const scheduledAt = scheduledInstant(input, timezone);

    // Attendee must be a real, in-workspace employee.
    const attendee = await db.employee.findFirst({
      where: { id: input.attendeeId, workspaceId, deletedAt: null },
      select: { id: true, managerId: true, departmentId: true },
    });
    if (!attendee) throw new Error('Attendee not found in this workspace');

    // Verify organizer's permission scope over the chosen attendee (prevent IDOR)
    if (scope !== 'all') {
      const organizer = await db.employee.findFirst({
        where: { id: organizerId, workspaceId },
        select: { id: true, managerId: true, departmentId: true },
      });

      // Anyone may book a 1:1 with their own manager or a direct report; wider scopes reach further.
      const isReport = attendee.managerId === organizerId;
      const isManager = organizer?.managerId === attendee.id;
      if (scope === 'own') {
        if (!isReport && !isManager) {
          throw new Error('You can schedule a 1:1 with your manager or your direct reports');
        }
      } else if (scope === 'team') {
        if (!isReport && !isManager) {
          throw new Error('You may only schedule 1:1 meetings with your direct reports or manager');
        }
      } else if (scope === 'department') {
        const inDept = organizer?.departmentId && attendee.departmentId === organizer.departmentId;
        if (!inDept && !isReport && !isManager) {
          throw new Error('Attendee is outside your department scope');
        }
      }
    }

    const meetingLink = sanitizeUrl(input.meetingLink);
    const duration = input.durationMinutes && input.durationMinutes > 0 ? Math.min(1440, Math.round(input.durationMinutes)) : 30;

    const m = await db.oneOnOneMeeting.create({
      data: {
        workspaceId,
        organizerId,
        attendeeId: input.attendeeId,
        scheduledAt,
        durationMinutes: duration,
        location: input.location?.trim() || undefined,
        meetingLink: meetingLink || undefined,
        agenda: input.agenda?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
      },
      include: ONE_ON_ONE_INCLUDE,
    });

    await this.notifyParty(m, m.attendeeId, '1:1 scheduled', `${fullName(m.organizer)} booked a 1:1 with you for ${whenText(scheduledAt, timezone)} (${m.durationMinutes} min).`, db);
    return toRow(m, timezone);
  }

  /** Tells one of the two people something about their 1:1. A failed notice mustn't undo the change itself. */
  private async notifyParty(m: OneOnOneWithRelations, employeeId: string | null, title: string, message: string, db: PrismaClient): Promise<void> {
    if (!employeeId) return;
    try {
      const person = await db.employee.findFirst({ where: { id: employeeId, workspaceId: m.workspaceId, deletedAt: null }, select: { userId: true } });
      if (!person?.userId) return;
      await notificationService.create(person.userId, title, message, db, { type: 'info', category: 'general', actionUrl: '/performance-reviews?tab=11s' });
    } catch {
      // The booking is saved; a missed notice is not worth an error.
    }
  }

  async update(
    id: string,
    patch: Record<string, unknown>,
    workspaceId: string,
    viewerEmployeeId: string | null,
    canSeeAll: boolean,
    db: PrismaClient,
  ): Promise<OneOnOneRow> {
    const existing = await db.oneOnOneMeeting.findFirst({
      where: { id, workspaceId },
      select: { id: true, organizerId: true, attendeeId: true, scheduledAt: true, status: true },
    });
    if (!existing) throw new Error('Meeting not found');
    if (!canSeeAll && existing.organizerId !== viewerEmployeeId && existing.attendeeId !== viewerEmployeeId) {
      throw new Error('Not permitted to modify this meeting');
    }

    const data: Prisma.OneOnOneMeetingUpdateInput = {};
    const timezone = await getWorkspaceTimezone(workspaceId, db);
    let scheduledAt: Date | undefined;
    if (patch.scheduledAt || patch.date || patch.time) {
      // Only the part that was sent changes; the other half keeps its current value.
      scheduledAt = scheduledInstant({
        scheduledAt: patch.scheduledAt as string | undefined,
        date: (patch.date as string | undefined) || calendarDay(existing.scheduledAt, timezone).toISOString().slice(0, 10),
        time: (patch.time as string | undefined) || clockTime(existing.scheduledAt, timezone),
      }, timezone);
      data.scheduledAt = scheduledAt;
    }
    if (Number(patch.durationMinutes) > 0) data.durationMinutes = Math.min(1440, Math.round(Number(patch.durationMinutes)));
    if (patch.location !== undefined) data.location = (patch.location as string) || null;
    if (patch.meetingLink !== undefined) data.meetingLink = sanitizeUrl(patch.meetingLink as string);
    if (patch.agenda !== undefined) data.agenda = (patch.agenda as string) || null;
    if (patch.notes !== undefined) data.notes = (patch.notes as string) || null;
    const status = normalizeStatus(patch.status);
    if (status === 'COMPLETED' && (scheduledAt ?? existing.scheduledAt).getTime() > Date.now()) {
      throw new Error("This 1:1 hasn't happened yet. Mark it complete after the meeting.");
    }
    if (status) data.status = status;

    const m = await db.oneOnOneMeeting.update({ where: { id }, data, include: ONE_ON_ONE_INCLUDE });

    const byAttendee = viewerEmployeeId === m.attendeeId;
    const other = byAttendee ? m.organizerId : m.attendeeId;
    const actor = byAttendee ? fullName(m.attendee) : fullName(m.organizer);
    if (status === 'CANCELLED' && existing.status !== 'CANCELLED') {
      await this.notifyParty(m, other, '1:1 cancelled', `${actor} cancelled your 1:1 on ${whenText(existing.scheduledAt, timezone)}.`, db);
    } else if (scheduledAt && scheduledAt.getTime() !== existing.scheduledAt.getTime()) {
      await this.notifyParty(m, other, '1:1 moved', `${actor} moved your 1:1 to ${whenText(scheduledAt, timezone)}.`, db);
    }
    return toRow(m, timezone);
  }

  async softDelete(
    id: string,
    workspaceId: string,
    viewerEmployeeId: string | null,
    canSeeAll: boolean,
    db: PrismaClient,
  ): Promise<void> {
    const existing = await db.oneOnOneMeeting.findFirst({
      where: { id, workspaceId, deletedAt: null },
      select: { id: true, organizerId: true, attendeeId: true },
    });
    if (!existing) throw new Error('Meeting not found');
    if (!canSeeAll && existing.organizerId !== viewerEmployeeId && existing.attendeeId !== viewerEmployeeId) {
      throw new Error('Not permitted to cancel this meeting');
    }
    await db.oneOnOneMeeting.update({ where: { id }, data: { deletedAt: new Date(), status: 'CANCELLED' } });
  }

  async bulkAction(
    ids: string[],
    action: 'delete' | 'archive' | 'restore',
    workspaceId: string,
    viewerEmployeeId: string | null,
    canSeeAll: boolean,
    db: PrismaClient,
  ): Promise<number> {
    const ownershipFilter: Prisma.OneOnOneMeetingWhereInput = canSeeAll
      ? {}
      : { OR: [{ organizerId: viewerEmployeeId ?? '__none__' }, { attendeeId: viewerEmployeeId ?? '__none__' }] };

    if (action === 'restore') {
      const res = await db.oneOnOneMeeting.updateMany({
        where: { id: { in: ids }, workspaceId, ...ownershipFilter },
        data: { deletedAt: null },
      });
      return res.count;
    }
    const res = await db.oneOnOneMeeting.updateMany({
      where: { id: { in: ids }, workspaceId, deletedAt: null, ...ownershipFilter },
      data: { deletedAt: new Date(), status: 'CANCELLED' },
    });
    return res.count;
  }
}

export const oneOnOneService = new OneOnOneService();

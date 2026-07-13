import type { Prisma, PrismaClient, OneOnOneStatus } from '@prisma/tenant-client';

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
  attendeeId: string;
  attendeeName: string;
  attendeeRole: string | null;
  attendeeAvatarUrl: string | null;
  scheduledAt: string;
  durationMinutes: number;
  location: string | null;
  meetingLink: string | null;
  agenda: string | null;
  notes: string | null;
  status: OneOnOneStatus;
  createdAt: string;
  updatedAt: string;
}

function toRow(m: OneOnOneWithRelations): OneOnOneRow {
  return {
    id: m.id,
    organizerId: m.organizerId,
    organizerName: fullName(m.organizer),
    attendeeId: m.attendeeId,
    attendeeName: fullName(m.attendee),
    attendeeRole: m.attendee.jobTitle ?? null,
    attendeeAvatarUrl: m.attendee.avatarUrl ?? null,
    scheduledAt: m.scheduledAt.toISOString(),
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

/** Combine a `date` (YYYY-MM-DD) + optional `time` (HH:mm) into a Date, or parse a full ISO string. */
function resolveScheduledAt(input: { scheduledAt?: string; date?: string; time?: string }): Date | null {
  if (input.scheduledAt) {
    const d = new Date(input.scheduledAt);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (input.date) {
    const time = input.time && /^\d{1,2}:\d{2}$/.test(input.time.trim()) ? input.time.trim() : '09:00';
    const d = new Date(`${input.date}T${time.padStart(5, '0')}:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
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
    return rows.map(toRow);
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
    return toRow(m);
  }

  async create(
    input: CreateOneOnOneInput,
    organizerId: string | null,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<OneOnOneRow> {
    if (!organizerId) throw new Error('Your account is not linked to an employee record, so you cannot organize a 1:1.');
    if (!input.attendeeId?.trim()) throw new Error('An attendee is required');
    if (input.attendeeId === organizerId) throw new Error('You cannot schedule a 1:1 with yourself');

    const scheduledAt = resolveScheduledAt(input);
    if (!scheduledAt) throw new Error('A valid date is required');

    // Attendee must be a real, in-workspace employee.
    const attendee = await db.employee.findFirst({
      where: { id: input.attendeeId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!attendee) throw new Error('Attendee not found in this workspace');

    const m = await db.oneOnOneMeeting.create({
      data: {
        workspaceId,
        organizerId,
        attendeeId: input.attendeeId,
        scheduledAt,
        durationMinutes: input.durationMinutes && input.durationMinutes > 0 ? Math.round(input.durationMinutes) : 30,
        location: input.location?.trim() || undefined,
        meetingLink: input.meetingLink?.trim() || undefined,
        agenda: input.agenda?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
      },
      include: ONE_ON_ONE_INCLUDE,
    });
    return toRow(m);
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
      select: { id: true, organizerId: true, attendeeId: true },
    });
    if (!existing) throw new Error('Meeting not found');
    if (!canSeeAll && existing.organizerId !== viewerEmployeeId && existing.attendeeId !== viewerEmployeeId) {
      throw new Error('Not permitted to modify this meeting');
    }

    const data: Prisma.OneOnOneMeetingUpdateInput = {};
    const scheduledAt = resolveScheduledAt({
      scheduledAt: typeof patch.scheduledAt === 'string' ? patch.scheduledAt : undefined,
      date: typeof patch.date === 'string' ? patch.date : undefined,
      time: typeof patch.time === 'string' ? patch.time : undefined,
    });
    if (scheduledAt) data.scheduledAt = scheduledAt;
    if (typeof patch.durationMinutes === 'number' && patch.durationMinutes > 0) data.durationMinutes = Math.round(patch.durationMinutes);
    if (patch.location !== undefined) data.location = (patch.location as string) || null;
    if (patch.meetingLink !== undefined) data.meetingLink = (patch.meetingLink as string) || null;
    if (patch.agenda !== undefined) data.agenda = (patch.agenda as string) || null;
    if (patch.notes !== undefined) data.notes = (patch.notes as string) || null;
    const status = normalizeStatus(patch.status);
    if (status) data.status = status;

    const m = await db.oneOnOneMeeting.update({ where: { id }, data, include: ONE_ON_ONE_INCLUDE });
    return toRow(m);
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

import { parseShiftHours } from '../utils/clockTime';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   ShiftTemplate service — reusable shift-pattern templates (e.g. "Rotating
   3-Shift"). Each template bundles a set of shift slots as JSON; "Use
   template" (apply) turns those slots into real Schedule rows.
──────────────────────────────────────────────────────────────────── */

const TONES = ['primary', 'success', 'warning', 'info', 'destructive', 'emerald'] as const;
const TONE_TO_COLOR: Record<string, string> = {
  primary: 'blue',
  success: 'green',
  warning: 'amber',
  info: 'blue',
  destructive: 'violet',
  emerald: 'green',
};

export interface ShiftTemplateSlot {
  name: string;
  startTime: string;
  endTime: string;
  headcount: number;
}

export interface ShiftTemplateRow {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  tone: string;
  cycleWeeks: number;
  slots: ShiftTemplateSlot[];
  shiftsCount: number;
  employeesCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function sanitizeSlots(input: unknown): ShiftTemplateSlot[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s) => ({
      name: typeof s.name === 'string' && s.name.trim() ? s.name.trim() : 'Shift',
      startTime: typeof s.startTime === 'string' ? s.startTime : '09:00',
      endTime: typeof s.endTime === 'string' ? s.endTime : '17:00',
      headcount: Number.isFinite(Number(s.headcount)) ? Math.max(0, Math.trunc(Number(s.headcount))) : 0,
    }));
}

/** Slots as sent by a form: their times must be real ones. */
function checkedSlots(input: unknown): ShiftTemplateSlot[] {
  return sanitizeSlots(input).map((slot) => ({
    ...slot,
    ...parseShiftHours(slot.startTime, slot.endTime, slot.name),
  }));
}

function toRow(t: Prisma.ShiftTemplateGetPayload<Record<string, never>>): ShiftTemplateRow {
  const slots = sanitizeSlots(t.slots);
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    icon: t.icon,
    tone: t.tone,
    cycleWeeks: t.cycleWeeks,
    slots,
    shiftsCount: slots.length,
    employeesCount: slots.reduce((sum, s) => sum + s.headcount, 0),
    isActive: t.isActive,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    deletedAt: t.deletedAt?.toISOString() ?? null,
  };
}

export interface ShiftTemplateListFilters {
  search?: string;
}

export interface CreateShiftTemplateInput {
  name: string;
  description?: string;
  icon?: string;
  tone?: string;
  cycleWeeks?: number;
  slots?: unknown;
  isActive?: boolean;
}

export interface ApplyShiftTemplateResult {
  createdCount: number;
  reusedCount: number;
  scheduleIds: string[];
}

export class ShiftTemplateService {
  async list(filters: ShiftTemplateListFilters, workspaceId: string, db: PrismaClient): Promise<ShiftTemplateRow[]> {
    const where: Prisma.ShiftTemplateWhereInput = { workspaceId, deletedAt: null };
    if (filters.search?.trim()) where.name = { contains: filters.search.trim(), mode: 'insensitive' };
    const rows = await db.shiftTemplate.findMany({ where, orderBy: { createdAt: 'desc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<ShiftTemplateRow | null> {
    const t = await db.shiftTemplate.findFirst({ where: { id, workspaceId, deletedAt: null } });
    return t ? toRow(t) : null;
  }

  async create(input: CreateShiftTemplateInput, workspaceId: string, db: PrismaClient): Promise<ShiftTemplateRow> {
    if (!input.name?.trim()) throw new Error('Template name is required');
    const existing = await db.shiftTemplate.findFirst({
      where: { workspaceId, name: { equals: input.name.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('A template with this name already exists');

    const slots = checkedSlots(input.slots);
    if (slots.length === 0) throw new Error('At least one shift is required');

    const template = await db.shiftTemplate.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        icon: input.icon ?? 'Sun',
        tone: input.tone && (TONES as readonly string[]).includes(input.tone) ? input.tone : 'primary',
        cycleWeeks: input.cycleWeeks && input.cycleWeeks > 0 ? Math.trunc(input.cycleWeeks) : 1,
        slots: slots as unknown as Prisma.InputJsonValue,
        isActive: input.isActive ?? true,
      },
    });
    return toRow(template);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<ShiftTemplateRow> {
    const existing = await db.shiftTemplate.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Template not found');

    const data: Prisma.ShiftTemplateUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) {
      const nameConflict = await db.shiftTemplate.findFirst({
        where: { workspaceId, name: { equals: patch.name.trim(), mode: 'insensitive' }, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (nameConflict) throw new Error('A template with this name already exists');
      data.name = patch.name.trim();
    }
    if (patch.description !== undefined) data.description = (patch.description as string | null)?.toString().trim() || null;
    if (typeof patch.icon === 'string') data.icon = patch.icon;
    if (typeof patch.tone === 'string' && (TONES as readonly string[]).includes(patch.tone)) data.tone = patch.tone;
    if (patch.cycleWeeks !== undefined && Number.isFinite(Number(patch.cycleWeeks))) {
      data.cycleWeeks = Math.max(1, Math.trunc(Number(patch.cycleWeeks)));
    }
    if (patch.slots !== undefined) {
      const slots = checkedSlots(patch.slots);
      if (slots.length === 0) throw new Error('At least one shift is required');
      data.slots = slots as unknown as Prisma.InputJsonValue;
    }
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const template = await db.shiftTemplate.update({ where: { id }, data });
    return toRow(template);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.shiftTemplate.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Template not found');
    await db.shiftTemplate.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.shiftTemplate.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.shiftTemplate.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /** Turn each slot into a real Schedule — reuses an existing shift with the same name instead of erroring. */
  async apply(id: string, workspaceId: string, db: PrismaClient): Promise<ApplyShiftTemplateResult> {
    const template = await db.shiftTemplate.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!template) throw new Error('Template not found');
    const slots = sanitizeSlots(template.slots);
    if (slots.length === 0) throw new Error('This template has no shifts to apply');

    const color = TONE_TO_COLOR[template.tone] ?? 'blue';
    let createdCount = 0;
    let reusedCount = 0;
    const scheduleIds: string[] = [];

    for (const slot of slots) {
      const existing = await db.schedule.findFirst({
        where: { workspaceId, name: { equals: slot.name, mode: 'insensitive' }, deletedAt: null },
        select: { id: true },
      });
      if (existing) {
        reusedCount += 1;
        scheduleIds.push(existing.id);
        continue;
      }
      const created = await db.schedule.create({
        data: {
          workspaceId,
          name: slot.name,
          startTime: slot.startTime,
          endTime: slot.endTime,
          color,
          recurrence: 'weekdays',
        },
      });
      createdCount += 1;
      scheduleIds.push(created.id);
    }

    return { createdCount, reusedCount, scheduleIds };
  }
}

export const shiftTemplateService = new ShiftTemplateService();

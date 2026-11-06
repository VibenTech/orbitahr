import type { PrismaClient } from '@prisma/tenant-client';

export const EMAIL_NOTIFICATION_GROUPS = [
  {
    id: 'projects',
    label: 'Projects',
    events: [
      { id: 'project_member_added', label: 'Added to a project', defaultEnabled: true },
      { id: 'task_assigned', label: 'Task assigned or reassigned', defaultEnabled: true },
    ],
  },
  {
    id: 'assets',
    label: 'Assets',
    events: [
      { id: 'asset_assigned', label: 'Asset assigned', defaultEnabled: true },
      { id: 'asset_returned', label: 'Asset returned or unassigned', defaultEnabled: true },
    ],
  },
  {
    id: 'approvals',
    label: 'Approvals',
    events: [
      { id: 'leave_decision', label: 'Leave request approved or rejected', defaultEnabled: true },
      { id: 'expense_decision', label: 'Expense claim approved or rejected', defaultEnabled: true },
    ],
  },
  {
    id: 'people',
    label: 'People operations',
    events: [
      { id: 'onboarding_started', label: 'Onboarding checklist started', defaultEnabled: true },
      { id: 'compliance_expiry_digest', label: 'Document and visa expiry digest', defaultEnabled: true },
    ],
  },
] as const;

export type EmailNotificationEvent = (typeof EMAIL_NOTIFICATION_GROUPS)[number]['events'][number]['id'];

const EVENT_DEFAULTS = Object.fromEntries(
  EMAIL_NOTIFICATION_GROUPS.flatMap((group) => group.events.map((event) => [event.id, event.defaultEnabled])),
) as Record<EmailNotificationEvent, boolean>;

export async function getEmailNotificationPreferences(db: PrismaClient): Promise<Record<EmailNotificationEvent, boolean>> {
  const rows = await db.setting.findMany({ where: { category: 'email_notifications' } });
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(
    Object.entries(EVENT_DEFAULTS).map(([id, defaultEnabled]) => [
      id,
      stored.has(`email.${id}`) ? stored.get(`email.${id}`) === 'true' : defaultEnabled,
    ]),
  ) as Record<EmailNotificationEvent, boolean>;
}

export async function isEmailNotificationEnabled(db: PrismaClient, event: EmailNotificationEvent): Promise<boolean> {
  const setting = await db.setting.findUnique({ where: { key: `email.${event}` }, select: { value: true, category: true } });
  if (!setting || setting.category !== 'email_notifications') return EVENT_DEFAULTS[event];
  return setting.value === 'true';
}

export async function saveEmailNotificationPreferences(
  db: PrismaClient,
  preferences: Partial<Record<EmailNotificationEvent, boolean>>,
): Promise<Record<EmailNotificationEvent, boolean>> {
  const allowed = new Set(Object.keys(EVENT_DEFAULTS));
  const updates = Object.entries(preferences);
  if (updates.some(([key, value]) => !allowed.has(key) || typeof value !== 'boolean')) {
    throw new Error('Invalid email notification preferences');
  }

  await Promise.all(updates.map(([key, value]) => db.setting.upsert({
    where: { key: `email.${key}` },
    update: { value: String(value), category: 'email_notifications', isSensitive: false },
    create: { key: `email.${key}`, value: String(value), category: 'email_notifications', isSensitive: false },
  })));
  return getEmailNotificationPreferences(db);
}

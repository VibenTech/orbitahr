import { getTenantDb } from '@orbitahr/shared-middleware';
import { masterPrisma } from '../lib/masterPrisma';
import { logWarn, serializeErrorForLog } from '../lib/logger';
import { publishDueAnnouncements } from '../services/announcementNotifier';

const EVERY_MS = 5 * 60 * 1000;

/** One pass over every active tenant whose plan includes announcements. A tenant that fails is logged and doesn't hold up the rest. */
export async function publishDueForAllTenants(): Promise<void> {
  const tenants = await masterPrisma.tenant.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      secretsPath: { not: null },
      features: { has: 'announcements' },
      OR: [{ plan: { not: 'FREE' } }, { trialEndsAt: null }, { trialEndsAt: { gt: new Date() } }],
    },
    select: { slug: true, secretsPath: true },
  });
  for (const { slug, secretsPath } of tenants) {
    try {
      await publishDueAnnouncements(await getTenantDb(slug, secretsPath!));
    } catch (err) {
      logWarn(undefined, 'announcements.publishDue.failed', { tenant: slug, ...serializeErrorForLog(err) });
    }
  }
}

/** Run now and every five minutes; a slow pass is never overlapped by the next. Returns a stop function. */
export function startAnnouncementPublisher(): () => void {
  let running = false;
  const tick = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      await publishDueForAllTenants();
    } catch (err) {
      logWarn(undefined, 'announcements.publishDue.failed', serializeErrorForLog(err));
    } finally {
      running = false;
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), EVERY_MS);
  return () => clearInterval(timer);
}

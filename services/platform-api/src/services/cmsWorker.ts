import { database } from '../db';
import { publishTarget, activity } from './cmsGovernance';
let running = false;
export async function runCmsWorker() {
    if (running)
        return;
    running = true;
    try {
        // The database advisory lock and transaction survive multiple API/worker instances.
        await database.$transaction(async (tx) => {
            const locked = await tx.$queryRaw<Array<{
                locked: boolean;
            }>> `SELECT pg_try_advisory_xact_lock(821303) AS locked`;
            if (!locked[0]?.locked)
                return;
            const jobs = await tx.cmsPublicationJob.findMany({ where: { state: 'PENDING', dueAt: { lte: new Date() } }, orderBy: { dueAt: 'asc' }, take: 10 });
            for (const job of jobs) {
                const actor = await tx.platformAdmin.findUnique({ where: { id: job.actorId } });
                try {
                    // Validate before mutation; a failed publication rolls back its savepoint.
                    await tx.$executeRawUnsafe('SAVEPOINT cms_publication');
                    if (!actor?.isActive || actor.cmsRole === 'EDITOR')
                        throw new Error('Publishing access was revoked');
                    await publishTarget(tx, job.target, job.version, actor.id, actor.cmsRole, true);
                    await tx.cmsPublicationJob.update({ where: { id: job.id }, data: { state: 'COMPLETED', attempts: { increment: 1 }, completedAt: new Date(), error: null } });
                    await tx.$executeRawUnsafe('RELEASE SAVEPOINT cms_publication');
                }
                catch (e) {
                    await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT cms_publication');
                    await tx.cmsPublicationJob.update({ where: { id: job.id }, data: { state: 'FAILED', attempts: { increment: 1 }, error: (e instanceof Error ? e.message : 'Publication failed').slice(0, 1000) } });
                    await activity(tx, job.actorId, 'schedule.failed', job.target, job.version);
                }
            }
        }, { timeout: 30000 });
        await database.$transaction(async (tx) => {
            const locked = await tx.$queryRaw<Array<{
                locked: boolean;
            }>> `SELECT pg_try_advisory_xact_lock(821304) AS locked`;
            if (!locked[0]?.locked)
                return;
            const rows = await tx.cmsDelivery.findMany({ where: { state: 'PENDING', nextAttempt: { lte: new Date() } }, orderBy: { createdAt: 'asc' }, take: 5 });
            for (const row of rows) {
                try {
                    const origin = process.env['CMS_REVALIDATION_URL'], secret = process.env['CMS_REVALIDATION_SECRET'];
                    if (!origin || !secret)
                        throw new Error('CMS revalidation URL/secret is not configured');
                    const response = await fetch(origin, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` }, body: JSON.stringify({ deliveryId: row.id, target: row.target, version: row.version }), signal: AbortSignal.timeout(4000) });
                    if (!response.ok)
                        throw new Error(`Cache endpoint returned HTTP ${response.status}`);
                    const result = await response.json() as {
                        revalidated?: boolean;
                    };
                    if (result.revalidated !== true)
                        throw new Error('Cache endpoint did not acknowledge revalidation');
                    await tx.cmsDelivery.update({ where: { id: row.id }, data: { state: 'DELIVERED', attempts: { increment: 1 }, deliveredAt: new Date(), error: null } });
                }
                catch (e) {
                    const attempts = row.attempts + 1;
                    await tx.cmsDelivery.update({ where: { id: row.id }, data: { state: attempts >= 5 ? 'FAILED' : 'PENDING', attempts, nextAttempt: new Date(Date.now() + Math.min(60000, 1000 * 2 ** attempts)), error: (e instanceof Error ? e.message : 'Delivery failed').slice(0, 1000) } });
                }
            }
        }, { timeout: 30000 });
    }
    finally {
        running = false;
    }
}
export function startCmsWorker() { const timer = setInterval(() => void runCmsWorker().catch(e => console.error('[cms-worker]', e.message)), 2000); timer.unref(); return timer; }

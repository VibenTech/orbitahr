import { Router } from 'express';
import { masterPrisma, database, cmsTransactionContext } from '../db';
import { CmsError, cmsActor, activity, loadTarget, parseTarget, canPublish, enqueueDelivery } from '../services/cmsGovernance';
import { platformOk, platformFail } from '../utils/platformJson';
export const governance = Router();
function wrap(fn: any) {
    return async (req: any, res: any, next: any) => {
        const json = res.json.bind(res);
        let payload: any;
        let status = 200;
        res.json = (body: any) => { payload = body; status = res.statusCode; return res; };
        try {
            await database.$transaction(tx => cmsTransactionContext.run(tx, () => fn(req, res, tx)), { isolationLevel: 'Serializable' });
            res.json = json;
            res.status(status);
            json(payload);
        }
        catch (e) {
            res.json = json;
            if (e instanceof CmsError)
                return platformFail(res, e.status, e.message);
            if ((e as any).code === 'P2034')
                return platformFail(res, 409, 'Concurrent change; retry');
            next(e);
        }
    };
}
function publisher(role: string) {
    if (!['OWNER', 'PUBLISHER'].includes(role))
        throw new CmsError(403, 'Publisher permission required');
}
export function cleanRedirectPath(value: unknown): string {
    if (typeof value !== 'string' || value.length > 500 || !/^\/(?:[a-zA-Z0-9_-]+\/?)*$/.test(value) || value === '/' || value.endsWith('/'))
        throw new CmsError(400, 'Use a local path without a trailing slash, encoding, query or fragment');
    const reserved = ['api', '_next', 'admin', 'dashboard', 'login', 'auth', 'website-cms', 'settings', 'tenants', 'marketing', 'demo-requests'];
    if (reserved.includes(value.split('/')[1]!))
        throw new CmsError(400, 'Reserved route');
    return value;
}
governance.get('/', async (req, res, next) => {
    try {
        const actor = await cmsActor(req);
        const [reviews, jobs, deliveries, events, redirects, pages, posts, chrome, theme, admins] = await Promise.all([
            masterPrisma.cmsReview.findMany(), masterPrisma.cmsPublicationJob.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }), masterPrisma.cmsDelivery.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }), masterPrisma.cmsActivity.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }), masterPrisma.cmsRedirect.findMany({ orderBy: { source: 'asc' } }), masterPrisma.cmsPage.findMany({ where: { status: { not: 'ARCHIVED' }, route: { not: '/careers' } }, select: { slug: true, title: true, draftVersion: true, publishedVersion: true } }), masterPrisma.cmsBlogPost.findMany({ where: { status: { not: 'ARCHIVED' } }, select: { id: true, draft: true, draftVersion: true, publishedVersion: true } }), masterPrisma.cmsSiteChrome.findUnique({ where: { id: 'global' } }), masterPrisma.cmsSiteTheme.findUnique({ where: { id: 'global' } }), actor.cmsRole === 'OWNER' ? masterPrisma.platformAdmin.findMany({ select: { id: true, name: true, email: true, cmsRole: true, isActive: true } }) : Promise.resolve([])
        ]);
        const targets = [...pages.map(p => ({ target: `page:${p.slug}`, title: p.title, version: p.draftVersion, publishedVersion: p.publishedVersion })), ...posts.map(p => ({ target: `blog:${p.id}`, title: (p.draft as any).title, version: p.draftVersion, publishedVersion: p.publishedVersion })), ...(chrome ? [{ target: 'site-chrome:global', title: 'Header & footer', version: chrome.draftVersion, publishedVersion: chrome.publishedVersion }] : []), ...(theme ? [{ target: 'theme:global', title: 'Theme', version: theme.draftVersion, publishedVersion: theme.publishedVersion }] : [])];
        platformOk(res, { role: actor.cmsRole, targets, reviews, jobs, deliveries, events, redirects, admins });
    }
    catch (e) {
        next(e);
    }
});
governance.post('/review', wrap(async (req: any, res: any, tx: any) => {
    const actor = await cmsActor(req);
    const { target } = parseTarget(req.body.target);
    const row = await loadTarget(tx, target);
    const { version, decision, note = '' } = req.body;
    if (!Number.isSafeInteger(version) || version !== row.draftVersion)
        throw new CmsError(409, 'Review the current draft version');
    if (typeof note !== 'string' || note.length > 1000)
        throw new CmsError(400, 'Use a note up to 1000 characters');
    if (!['submit', 'approve', 'reject'].includes(decision))
        throw new CmsError(400, 'Invalid review decision');
    const existing = await tx.cmsReview.findUnique({ where: { target } });
    if (decision === 'submit' && actor.cmsRole === 'PUBLISHER')
        throw new CmsError(403, 'Publishers do not submit edits');
    if (decision !== 'submit') {
        publisher(actor.cmsRole);
        if (!existing || existing.version !== version || existing.state !== 'IN_REVIEW')
            throw new CmsError(409, 'Submit this version for review first');
        if (existing.submittedBy === actor.id && actor.cmsRole !== 'OWNER')
            throw new CmsError(403, 'A different publisher must review the changes');
    }
    const state = decision === 'submit' ? 'IN_REVIEW' : decision === 'approve' ? 'APPROVED' : 'REJECTED';
    const saved = await tx.cmsReview.upsert({ where: { target }, create: { target, version, state, submittedBy: actor.id, note }, update: { version, state, note, ...(decision === 'submit' ? { submittedBy: actor.id, reviewedBy: null } : { reviewedBy: actor.id }) } });
    await activity(tx, actor.id, `review.${decision}`, target, version, note);
    platformOk(res, saved);
}));
governance.post('/schedule', wrap(async (req: any, res: any, tx: any) => {
    const actor = await cmsActor(req);
    publisher(actor.cmsRole);
    const { target } = parseTarget(req.body.target);
    const version = req.body.version;
    if (!Number.isSafeInteger(version))
        throw new CmsError(400, 'Draft version required');
    await canPublish(tx, target, version, actor.cmsRole, true);
    const input = req.body.dueAt;
    if (typeof input !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(input))
        throw new CmsError(400, 'Provide an ISO date with timezone offset');
    const dueAt = new Date(input);
    if (!Number.isFinite(dueAt.getTime()) || dueAt.getTime() <= Date.now())
        throw new CmsError(400, 'Choose a future publication time');
    await tx.cmsPublicationJob.updateMany({ where: { target, state: 'PENDING' }, data: { state: 'CANCELLED', error: 'Replaced by a new schedule' } });
    const job = await tx.cmsPublicationJob.create({ data: { target, version, dueAt, actorId: actor.id } });
    await activity(tx, actor.id, 'schedule', target, version, dueAt.toISOString());
    platformOk(res, job, 201);
}));
for (const action of ['retry', 'cancel'])
    governance.post(`/jobs/:id/${action}`, wrap(async (req: any, res: any, tx: any) => {
        const actor = await cmsActor(req);
        publisher(actor.cmsRole);
        const job = await tx.cmsPublicationJob.findUnique({ where: { id: req.params.id } });
        if (!job)
            throw new CmsError(404, 'Job not found');
        if (action === 'retry') {
            if (job.state !== 'FAILED')
                throw new CmsError(409, 'Only failed jobs can be retried');
            await canPublish(tx, job.target, job.version, actor.cmsRole, true);
        }
        else if (!['PENDING', 'FAILED'].includes(job.state))
            throw new CmsError(409, 'Job already completed');
        const saved = await tx.cmsPublicationJob.update({ where: { id: job.id }, data: { state: action === 'retry' ? 'PENDING' : 'CANCELLED', actorId: actor.id, dueAt: action === 'retry' ? new Date() : job.dueAt, error: null } });
        await activity(tx, actor.id, `schedule.${action}`, job.target, job.version);
        platformOk(res, saved);
    }));
governance.put('/roles/:id', wrap(async (req: any, res: any, tx: any) => {
    const actor = await cmsActor(req);
    if (actor.cmsRole !== 'OWNER')
        throw new CmsError(403, 'Owner permission required');
    const role = req.body.role;
    if (!['OWNER', 'EDITOR', 'PUBLISHER'].includes(role))
        throw new CmsError(400, 'Invalid role');
    await tx.$executeRaw `SELECT pg_advisory_xact_lock(821301)`;
    const user = await tx.platformAdmin.findUnique({ where: { id: req.params.id } });
    if (!user)
        throw new CmsError(404, 'Account not found');
    if (user.isActive && user.cmsRole === 'OWNER' && role !== 'OWNER' && await tx.platformAdmin.count({ where: { isActive: true, cmsRole: 'OWNER' } }) <= 1)
        throw new CmsError(409, 'Keep at least one active Owner');
    await tx.platformAdmin.update({ where: { id: user.id }, data: { cmsRole: role } });
    await activity(tx, actor.id, 'role.change', `admin:${user.id}`, undefined, role);
    platformOk(res, { id: user.id, role });
}));
governance.post('/redirects', wrap(async (req: any, res: any, tx: any) => {
    const actor = await cmsActor(req);
    publisher(actor.cmsRole);
    const source = cleanRedirectPath(req.body.source);
    const destination = cleanRedirectPath(req.body.destination);
    const statusCode = req.body.statusCode ?? 308;
    if (![301, 302, 307, 308].includes(statusCode) || source === destination)
        throw new CmsError(400, 'Invalid redirect');
    await tx.$executeRaw `SELECT pg_advisory_xact_lock(821302)`;
    if (await tx.cmsPage.findUnique({ where: { route: source } }) || await tx.cmsBlogPost.findFirst({ where: { OR: [{ slug: source.replace(/^\/blog\//, '') }, { publishedSlug: source.replace(/^\/blog\//, '') }] } }))
        throw new CmsError(409, 'Source shadows a managed route');
    const all = await tx.cmsRedirect.findMany();
    const edges = new Map<string, string>(all.map((r: any) => [r.source, r.destination]));
    if (edges.has(source))
        throw new CmsError(409, 'Source already has a redirect');
    edges.set(source, destination);
    const seen = new Set<string>();
    let node = source;
    while (edges.has(node)) {
        if (seen.has(node))
            throw new CmsError(400, 'Redirect loop');
        seen.add(node);
        node = edges.get(node)!;
        if (seen.size > 50)
            throw new CmsError(400, 'Redirect chain too long');
    }
    const row = await tx.cmsRedirect.create({ data: { source, destination, statusCode, createdBy: actor.id } });
    await activity(tx, actor.id, 'redirect.create', source, undefined, destination);
    await enqueueDelivery(tx, `redirect:${row.id}`, 1);
    platformOk(res, row, 201);
}));
governance.delete('/redirects/:id', wrap(async (req: any, res: any, tx: any) => {
    const actor = await cmsActor(req);
    publisher(actor.cmsRole);
    const row = await tx.cmsRedirect.findUnique({ where: { id: req.params.id } });
    if (!row)
        throw new CmsError(404, 'Redirect not found');
    await tx.cmsRedirect.delete({ where: { id: row.id } });
    await activity(tx, actor.id, 'redirect.delete', row.source);
    await enqueueDelivery(tx, `redirect:${row.id}`, 2);
    platformOk(res, { removed: true });
}));
governance.post('/deliveries/:id/retry', wrap(async (req: any, res: any, tx: any) => {
    const actor = await cmsActor(req);
    publisher(actor.cmsRole);
    const row = await tx.cmsDelivery.findUnique({ where: { id: req.params.id } });
    if (!row)
        throw new CmsError(404, 'Delivery not found');
    if (row.state === 'DELIVERED')
        throw new CmsError(409, 'Delivery already completed');
    await tx.cmsDelivery.update({ where: { id: row.id }, data: { state: 'PENDING', nextAttempt: new Date(), error: null } });
    await activity(tx, actor.id, 'delivery.retry', row.target, row.version);
    platformOk(res, { queued: true });
}));

import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { Prisma, CmsRole } from '@prisma/master-client';
import { database, masterPrisma, cmsTransactionContext } from '../db';
import { platformFail } from '../utils/platformJson';
export class CmsError extends Error {
    constructor(public status: number, message: string) { super(message); }
}
export type TargetKind = 'page' | 'blog' | 'site-chrome' | 'theme';
export function parseTarget(target: unknown): {
    kind: TargetKind;
    key: string;
    target: string;
} {
    if (typeof target !== 'string' || target.length > 180)
        throw new CmsError(400, 'A valid CMS target is required');
    const match = /^(page|blog|site-chrome|theme):([a-zA-Z0-9-]+)$/.exec(target);
    if (!match || (['site-chrome', 'theme'].includes(match[1]!) && match[2] !== 'global'))
        throw new CmsError(400, 'Invalid CMS target');
    return { kind: match[1] as TargetKind, key: match[2]!, target };
}
export async function loadTarget(tx: Prisma.TransactionClient, target: string): Promise<any> {
    const { kind, key } = parseTarget(target);
    const row = kind === 'page' ? await tx.cmsPage.findUnique({ where: { slug: key } }) : kind === 'blog' ? await tx.cmsBlogPost.findUnique({ where: { id: key } }) : kind === 'theme' ? await tx.cmsSiteTheme.findUnique({ where: { id: key } }) : await tx.cmsSiteChrome.findUnique({ where: { id: key } });
    if (!row)
        throw new CmsError(404, 'CMS target not found');
    if ('status' in row && row.status === 'ARCHIVED')
        throw new CmsError(409, 'Restore archived content before publishing');
    return row;
}
export async function cmsActor(req: Request) {
    const id = req.platformAdmin?.adminId;
    if (!id)
        throw new CmsError(401, 'Authentication required');
    const actor = await masterPrisma.platformAdmin.findUnique({ where: { id } });
    if (!actor?.isActive)
        throw new CmsError(403, 'Active CMS account required');
    return actor;
}
export async function activity(tx: Prisma.TransactionClient, actorId: string | null, action: string, target: string, version?: number, note = '') {
    return tx.cmsActivity.create({ data: { actorId, action, target, version, note: note.slice(0, 1000) } });
}
export async function enqueueDelivery(tx: Prisma.TransactionClient, target: string, version: number) {
    await tx.cmsDelivery.upsert({ where: { target_version: { target, version } }, create: { target, version }, update: { state: 'PENDING', nextAttempt: new Date(), error: null } });
}
export async function canPublish(tx: Prisma.TransactionClient, target: string, version: number, role: CmsRole, scheduled = false) {
    if (role === 'EDITOR')
        throw new CmsError(403, 'Publisher or Owner permission required');
    const row = await loadTarget(tx, target);
    if (row.draftVersion !== version)
        throw new CmsError(409, 'Draft version changed; review the current version');
    if (role !== 'OWNER' || scheduled) {
        const review = await tx.cmsReview.findUnique({ where: { target } });
        if (review?.state !== 'APPROVED' || review.version !== version)
            throw new CmsError(409, 'Approve this exact draft version before publishing');
    }
    return row;
}
/** New uploads remain private until a published snapshot references them. */
export async function publishReferencedMedia(tx: Prisma.TransactionClient, snapshot: unknown) {
    const ids = [...new Set([...JSON.stringify(snapshot).matchAll(/\/api\/public\/(?:content\/)?media\/([a-zA-Z0-9_-]+)/g)].map(match => match[1]!))];
    if (ids.length)
        await tx.cmsMediaAsset.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: new Date() } });
}
export async function publishTarget(tx: Prisma.TransactionClient, target: string, version: number, actorId: string, role: CmsRole, scheduled = false) {
    const row = await canPublish(tx, target, version, role, scheduled);
    const { kind, key } = parseTarget(target);
    const now = new Date();
    if (kind === 'page') {
        if (!row.draftContent?.hero?.heading?.trim())
            throw new CmsError(400, 'Add a hero heading before publishing');
        await tx.cmsPage.update({ where: { id: row.id }, data: { publishedTitle: row.title, publishedContent: row.draftContent, publishedSeo: row.draftSeo, publishedVersion: version, status: 'PUBLISHED', publishedAt: now, publishedByAdminId: actorId } });
    }
    else if (kind === 'blog') {
        if (!row.draft?.title?.trim() || !row.draft?.body?.trim())
            throw new CmsError(400, 'Add a title and article body before publishing');
        if (await tx.cmsBlogPost.findFirst({ where: { id: { not: key }, publishedSlug: row.slug } }))
            throw new CmsError(409, 'That article URL is already published');
        await tx.cmsBlogPost.update({ where: { id: key }, data: { published: row.draft, publishedSlug: row.slug, publishedVersion: version, status: 'PUBLISHED', publishedAt: now } });
    }
    else if (kind === 'theme')
        await tx.cmsSiteTheme.update({ where: { id: key }, data: { publishedTheme: row.draftTheme, publishedVersion: version, publishedAt: now } });
    else
        await tx.cmsSiteChrome.update({ where: { id: key }, data: { publishedNavigation: row.draftNavigation, publishedFooter: row.draftFooter, publishedVersion: version, publishedAt: now } });
    await publishReferencedMedia(tx, row);
    await activity(tx, actorId, scheduled ? 'scheduled.publish' : 'publish', target, version);
    await enqueueDelivery(tx, target, version);
}
function requestTarget(req: Request, payload: any): string {
    if (req.path.startsWith('/pages/'))
        return `page:${req.params['slug']}`;
    if (req.path.startsWith('/blog/posts'))
        return `blog:${req.params['id'] ?? payload?.data?.id ?? 'new'}`;
    if (req.path.startsWith('/site-chrome'))
        return 'site-chrome:global';
    if (req.path.startsWith('/theme'))
        return 'theme:global';
    if (req.path === '/pages')
        return `page:${payload?.data?.slug ?? 'new'}`;
    return `${req.path.split('/')[1] ?? 'cms'}:${req.params['id'] ?? payload?.data?.id ?? 'global'}`;
}
/** Holds the JSON response until content, activity and outbox commit together. */
export function governedHandler(handler: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler {
    return async (req, res, next) => {
        const json = res.json.bind(res);
        let payload: any;
        let caught: unknown;
        let status = 200;
        res.json = ((body: any) => { payload = body; status = res.statusCode; return res; }) as Response['json'];
        try {
            await database.$transaction(tx => cmsTransactionContext.run(tx, async () => {
                const actor = await cmsActor(req);
                const preview = req.path.endsWith('/preview');
                const publishing = req.path.endsWith('/publish');
                if (!preview && actor.cmsRole === 'PUBLISHER' && !publishing)
                    throw new CmsError(403, 'Publisher accounts review and publish; Editor accounts edit content');
                if (publishing && actor.cmsRole === 'EDITOR')
                    throw new CmsError(403, 'Editor accounts cannot publish');
                if (req.path === '/crawler-settings' && actor.cmsRole !== 'OWNER')
                    throw new CmsError(403, 'Crawler settings publish immediately and require Owner permission');
                if (publishing) {
                    const target = requestTarget(req, null);
                    const row = await loadTarget(tx, target);
                    if (req.body?.expectedVersion !== undefined && req.body.expectedVersion !== row.draftVersion)
                        throw new CmsError(409, 'Draft version changed');
                    await canPublish(tx, target, row.draftVersion, actor.cmsRole);
                }
                await handler(req, res, (error?: unknown) => { caught = error ?? new Error('Unexpected handler continuation'); });
                if (caught)
                    throw caught;
                if (payload === undefined)
                    throw new Error('CMS mutation did not produce JSON');
                if (status >= 400)
                    throw new CmsError(status, payload.error ?? payload.message ?? 'CMS request failed');
                const target = requestTarget(req, payload);
                let version = payload?.data?.draftVersion as number | undefined;
                if (publishing) {
                    await publishReferencedMedia(tx, payload);
                    version = payload?.data?.publishedVersion ?? version;
                    await enqueueDelivery(tx, target, version!);
                }
                else if (!preview && ['page', 'blog', 'site-chrome', 'theme'].includes(target.split(':')[0]!)) {
                    await tx.cmsReview.deleteMany({ where: { target } });
                    await tx.cmsPublicationJob.updateMany({ where: { target, state: 'PENDING' }, data: { state: 'CANCELLED', error: 'Draft changed; review and schedule again' } });
                }
                if (req.path === '/crawler-settings' || req.path.startsWith('/media')) {
                    const latest = await tx.cmsDelivery.aggregate({ where: { target }, _max: { version: true } });
                    await enqueueDelivery(tx, target, (latest._max.version ?? 0) + 1);
                }
                await activity(tx, actor.id, publishing ? 'publish' : preview ? 'preview' : req.method === 'DELETE' ? 'delete' : req.path.includes('restore') ? 'restore' : req.path.includes('archive') ? 'archive' : 'draft.save', target, version, typeof req.body?.changeNote === 'string' ? req.body.changeNote : '');
            }), { isolationLevel: 'Serializable', timeout: 30000, maxWait: 10000 });
            res.json = json;
            res.status(status);
            json(payload);
        }
        catch (error) {
            res.json = json;
            if (error instanceof CmsError)
                return platformFail(res, error.status, error.message);
            if ((error as any)?.code === 'P2034')
                return platformFail(res, 409, 'Concurrent CMS change; reload and retry');
            next(error);
        }
    };
}
export async function requireCmsRead(req: Request, res: Response, next: NextFunction) {
    try {
        await cmsActor(req);
        res.setHeader('Cache-Control', 'private, no-store');
        next();
    }
    catch (e) {
        if (e instanceof CmsError)
            return platformFail(res, e.status, e.message);
        next(e);
    }
}

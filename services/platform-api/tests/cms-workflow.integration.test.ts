import { test, expect, afterAll } from 'bun:test';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '../../../packages/prisma-master/client';
const session = JSON.parse(readFileSync('.local/cms-qa/session.json', 'utf8'));
const url = readFileSync('.local/cms-qa/database-url', 'utf8').trim();
if (!new URL(url).pathname.includes('cms_qa_'))
    throw new Error('Run only against an isolated CMS QA database');
process.env.MASTER_DATABASE_URL = url;
process.env.CMS_REVALIDATION_URL = 'http://127.0.0.1:3313/api/cms-revalidate';
process.env.CMS_REVALIDATION_SECRET = session.cacheSecret;
const { runCmsWorker } = await import('../src/services/cmsWorker');
const db = new PrismaClient({ datasources: { db: { url } } });
const base = 'http://127.0.0.1:4101', stamp = Date.now().toString(), route = `/cms-qa-${stamp}`;
const token = (role = 'OWNER') => session.admins.find((a: any) => a.role === role).token;
async function api(path: string, method = 'GET', body?: any, role = 'OWNER') { const response = await fetch(`${base}/api/platform/cms${path}`, { method, headers: { Authorization: `Bearer ${token(role)}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); const payload = await response.json(); return { status: response.status, data: payload.data, error: payload.error, response }; }
async function publicGet(path: string) { const response = await fetch(`${base}/api/public/content${path}`); const payload = await response.json(); return { status: response.status, data: payload.data, response }; }
let page: any, post: any, chrome: any, theme: any, previewToken: string, jobId: string;
const draft = (heading: string) => ({ hero: { heading, description: 'QA content' }, sections: [] });
const seo = { title: 'CMS QA', description: 'Isolated test content', canonicalUrl: '', noIndex: true, noFollow: true };
test('active accounts have database-backed roles; unauthenticated CMS is rejected', async () => {
    expect((await fetch(`${base}/api/platform/cms/pages`)).status).toBe(401);
    for (const role of ['OWNER', 'EDITOR', 'PUBLISHER'])
        expect((await api('/governance', 'GET', undefined, role)).data.role).toBe(role);
});
test('Editor creates and saves a private page; Publisher cannot edit', async () => {
    const created = await api('/pages', 'POST', { title: 'CMS workflow QA', route }, 'EDITOR');
    expect(created.status).toBe(201);
    page = created.data;
    const saved = await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: page.draftVersion, title: page.title, content: draft('CMS_QA_DRAFT_ONLY'), seo }, 'EDITOR');
    expect(saved.status).toBe(200);
    page = saved.data;
    expect((await publicGet(`/${page.slug}`)).status).toBe(404);
    expect((await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: page.draftVersion, title: page.title, content: draft('Blocked publisher edit'), seo }, 'PUBLISHER')).status).toBe(403);
    expect((await api(`/pages/${page.slug}/publish`, 'POST', {}, 'EDITOR')).status).toBe(403);
    expect((await api(`/pages/${page.slug}/publish`, 'POST', {}, 'PUBLISHER')).status).toBe(409);
});
test('private preview snapshots are no-store/noindex and do not save or publish a page', async () => {
    const response = await api(`/pages/${page.slug}/preview`, 'POST', { title: 'QA preview', content: draft('CMS_QA_UNSAVED_PREVIEW'), seo }, 'EDITOR');
    expect(response.status).toBe(200);
    previewToken = response.data.token;
    const preview = await publicGet(`/preview/${previewToken}?slug=${page.slug}`);
    expect(preview.status).toBe(200);
    expect(preview.data.content.hero.heading).toBe('CMS_QA_UNSAVED_PREVIEW');
    expect(preview.response.headers.get('cache-control')).toContain('no-store');
    expect(preview.response.headers.get('x-robots-tag')).toContain('noindex');
    expect((await api(`/pages/${page.slug}`)).data.draftVersion).toBe(page.draftVersion);
    expect((await publicGet(`/${page.slug}`)).status).toBe(404);
});
test('review binds a version, approval enables publishing, outbox and activity commit together', async () => {
    expect((await api('/governance/review', 'POST', { target: `page:${page.slug}`, version: page.draftVersion, decision: 'submit' }, 'EDITOR')).status).toBe(200);
    expect((await api('/governance/review', 'POST', { target: `page:${page.slug}`, version: page.draftVersion, decision: 'approve' }, 'EDITOR')).status).toBe(403);
    expect((await api('/governance/review', 'POST', { target: `page:${page.slug}`, version: page.draftVersion, decision: 'approve' }, 'PUBLISHER')).status).toBe(200);
    expect((await api(`/pages/${page.slug}/publish`, 'POST', { expectedVersion: page.draftVersion }, 'PUBLISHER')).status).toBe(200);
    const published = await publicGet(`/${page.slug}`);
    expect(published.data.content.hero.heading).toBe('CMS_QA_DRAFT_ONLY');
    expect(published.response.headers.get('cache-control')).toBe('no-store');
    expect(await db.cmsDelivery.count({ where: { target: `page:${page.slug}`, version: page.draftVersion } })).toBe(1);
    expect(await db.cmsActivity.count({ where: { target: `page:${page.slug}`, action: 'publish' } })).toBe(1);
});
test('saving invalidates approval, leaves published content/SEO intact, conflicts do not create activity', async () => {
    const count = await db.cmsActivity.count();
    const conflict = await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: 0, title: page.title, content: draft('Bad conflict'), seo }, 'EDITOR');
    expect(conflict.status).toBe(409);
    expect(await db.cmsActivity.count()).toBe(count);
    const saved = await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: page.draftVersion, title: page.title, content: draft('CMS_QA_SECOND_DRAFT'), seo: { ...seo, title: 'Unpublished SEO marker' } }, 'EDITOR');
    expect(saved.status).toBe(200);
    page = saved.data;
    expect(await db.cmsReview.findUnique({ where: { target: `page:${page.slug}` } })).toBeNull();
    const published = await publicGet(`/${page.slug}`);
    expect(published.data.content.hero.heading).toBe('CMS_QA_DRAFT_ONLY');
    expect(published.data.seo.title).toBe('CMS QA');
    expect((await api(`/pages/${page.slug}/publish`, 'POST', {}, 'PUBLISHER')).status).toBe(409);
});
test('restoring a page creates a new draft and never changes the public snapshot', async () => {
    const restored = await api(`/pages/${page.slug}/revisions/2/restore`, 'POST', { expectedVersion: page.draftVersion }, 'EDITOR');
    expect(restored.status).toBe(200);
    expect(restored.data.draftVersion).toBe(page.draftVersion + 1);
    page = restored.data;
    expect(page.draftContent.hero.heading).toBe('CMS_QA_DRAFT_ONLY');
    expect((await publicGet(`/${page.slug}`)).data.version).toBe(2);
});
test('scheduled publication requires approval and stores a UTC instant', async () => {
    const target = `page:${page.slug}`;
    expect((await api('/governance/schedule', 'POST', { target, version: page.draftVersion, dueAt: new Date(Date.now() + 60000).toISOString() })).status).toBe(409);
    for (const [decision, role] of [['submit', 'EDITOR'], ['approve', 'PUBLISHER']])
        expect((await api('/governance/review', 'POST', { target, version: page.draftVersion, decision }, role)).status).toBe(200);
    const scheduled = await api('/governance/schedule', 'POST', { target, version: page.draftVersion, dueAt: new Date(Date.now() + 60000).toISOString() }, 'PUBLISHER');
    expect(scheduled.status).toBe(201);
    jobId = scheduled.data.id;
    await db.cmsPublicationJob.update({ where: { id: jobId }, data: { dueAt: new Date(Date.now() - 1000) } });
}, 10000);
test('worker publishes a due version exactly once; cache delivery completes', async () => {
    await runCmsWorker();
    const end = Date.now() + 20000;
    let job;
    do {
        job = await db.cmsPublicationJob.findUnique({ where: { id: jobId } });
        if (job?.state === 'COMPLETED')
            break;
        await new Promise(r => setTimeout(r, 300));
    } while (Date.now() < end);
    expect(job?.state).toBe('COMPLETED');
    expect(job?.attempts).toBe(1);
    let delivery = await db.cmsDelivery.findUniqueOrThrow({ where: { target_version: { target: `page:${page.slug}`, version: page.draftVersion } } });
    for (let batch = 0; batch < 20 && delivery.state === 'PENDING'; batch++) {
        await runCmsWorker();
        delivery = await db.cmsDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    }
    expect(delivery.state).toBe('DELIVERED');
    expect(delivery.deliveredAt).not.toBeNull();
    expect((await publicGet(`/${page.slug}`)).data.version).toBe(page.draftVersion);
    expect(await db.cmsActivity.count({ where: { target: `page:${page.slug}`, action: 'scheduled.publish', version: page.draftVersion } })).toBe(1);
}, 25000);
test('blog edit/publish/restore keeps published articles visible and drafts private', async () => {
    const original = { title: 'QA article', excerpt: 'QA excerpt', body: 'QA original article', author: 'QA author', category: 'QA', tags: ['qa'], coverImageUrl: '', coverImageAlt: '', seoTitle: 'QA article', seoDescription: 'QA description', noIndex: true };
    const created = await api('/blog/posts', 'POST', { slug: `cms-qa-${stamp}`, draft: original }, 'EDITOR');
    expect(created.status).toBe(201);
    post = created.data;
    expect((await publicGet(`/blog-posts/${post.slug}`)).status).toBe(404);
    expect((await api(`/blog/posts/${post.id}/publish`, 'POST', {}, 'EDITOR')).status).toBe(403);
    expect((await api(`/blog/posts/${post.id}/publish`, 'POST', {})).status).toBe(200);
    const saved = await api(`/blog/posts/${post.id}/draft`, 'PUT', { slug: post.slug, expectedVersion: post.draftVersion, draft: { ...original, body: 'PRIVATE_BLOG_DRAFT' } }, 'EDITOR');
    expect(saved.status).toBe(200);
    post = saved.data;
    expect((await publicGet(`/blog-posts/${post.slug}`)).data.body).toBe('QA original article');
    const restored = await api(`/blog/posts/${post.id}/revisions/1/restore`, 'POST', { expectedVersion: post.draftVersion }, 'EDITOR');
    expect(restored.status).toBe(200);
    expect(restored.data.status).toBe('PUBLISHED');
    expect((await publicGet(`/blog-posts/${post.slug}`)).data.body).toBe('QA original article');
});
test('header/footer and theme draft/restore/publish have isolated snapshots', async () => {
    for (const kind of ['site-chrome', 'theme']) {
        const current = (await api(`/${kind}`)).data;
        const published = (await publicGet(`/${kind}`)).data;
        const body = kind === 'site-chrome' ? { navigation: { ...current.navigation, ctaLabel: 'PRIVATE_NAV_DRAFT' }, footer: current.footer } : { theme: { ...current.theme, layout: { ...current.theme.layout, buttonRadius: 11 } } };
        const saved = await api(`/${kind}/draft`, 'PUT', { expectedVersion: current.draftVersion, ...body }, 'EDITOR');
        expect(saved.status).toBe(200);
        expect((await publicGet(`/${kind}`)).data.version).toBe(published.version);
        const restored = await api(`/${kind}/revisions/${current.draftVersion}/restore`, 'POST', { expectedVersion: saved.data.draftVersion }, 'EDITOR');
        expect(restored.status).toBe(200);
        expect((await publicGet(`/${kind}`)).data.version).toBe(published.version);
        expect((await api(`/${kind}/publish`, 'POST', { expectedVersion: restored.data.draftVersion })).status).toBe(200);
    }
});
test('media upload, metadata, public delivery, usage-protected removal', async () => {
    const upload = await api('/media', 'POST', { filename: 'cms-qa.png', altText: 'QA image', dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jrN8AAAAASUVORK5CYII=' }, 'EDITOR');
    expect(upload.status).toBe(201);
    const media = upload.data;
    expect((await fetch(`${base}/api/public/content/media/${media.id}`)).status).toBe(404);
    expect((await fetch(`${base}/api/platform/cms/media/${media.id}/file`, { headers: { Authorization: `Bearer ${token('EDITOR')}` } })).status).toBe(200);
    expect((await fetch(`${base}/api/public/content/media/${media.id}?preview_token=${previewToken}`)).status).toBe(404);
    expect((await api(`/media/${media.id}`, 'PUT', { altText: 'Changed QA alt' }, 'EDITOR')).status).toBe(200);
    const chrome = (await api('/site-chrome')).data;
    const logoNavigation = { ...chrome.navigation, brandLogoUrl: `/api/public/content/media/${media.id}`, brandLogoAlt: 'QA website logo' };
    const savedChrome = await api('/site-chrome/draft', 'PUT', { expectedVersion: chrome.draftVersion, navigation: logoNavigation, footer: chrome.footer }, 'EDITOR');
    expect(savedChrome.status).toBe(200);
    expect((await api(`/media/${media.id}`, 'DELETE', undefined, 'EDITOR')).status).toBe(409);
    const content = draft('QA media page') as any;
    content.hero.imageUrl = `/api/public/content/media/${media.id}`;
    const saved = await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: page.draftVersion, title: page.title, content, seo }, 'EDITOR');
    expect(saved.status).toBe(200);
    page = saved.data;
    expect((await api(`/media/${media.id}`, 'DELETE', undefined, 'EDITOR')).status).toBe(409);
    const preview = await api(`/pages/${page.slug}/preview`, 'POST', { title: page.title, content, seo }, 'EDITOR');
    expect(preview.status).toBe(200);
    const privateImage = await fetch(`${base}/api/public/content/media/${media.id}?preview_token=${preview.data.token}`);
    expect(privateImage.status).toBe(200);
    expect(privateImage.headers.get('cache-control')).toContain('no-store');
    await db.cmsPreviewGrant.update({ where: { token: preview.data.token }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await fetch(`${base}/api/public/content/media/${media.id}?preview_token=${preview.data.token}`)).status).toBe(404);
    expect((await fetch(`${base}/api/public/content/media/${media.id}`)).status).toBe(404);
    expect((await api(`/pages/${page.slug}/publish`, 'POST', { expectedVersion: page.draftVersion })).status).toBe(200);
    const publicImage = await fetch(`${base}/api/public/content/media/${media.id}`);
    expect(publicImage.status).toBe(200);
    expect(publicImage.headers.get('content-type')).toContain('image/png');
    expect((await api(`/media/${media.id}`, 'DELETE', undefined, 'EDITOR')).status).toBe(409);
});
test('redirects reject reserved routes, managed routes, encoded paths and loops', async () => {
    for (const source of ['/api/private', '/pricing', '/bad%2fpath'])
        expect((await api('/governance/redirects', 'POST', { source, destination: '/about' }, 'PUBLISHER')).status).toBe(source === '/pricing' ? 409 : 400);
    const from = `/cms-qa-old-${stamp}`, to = `/cms-qa-new-${stamp}`;
    expect((await api('/governance/redirects', 'POST', { source: from, destination: to, statusCode: 308 }, 'EDITOR')).status).toBe(403);
    expect((await api('/governance/redirects', 'POST', { source: from, destination: to, statusCode: 308 }, 'PUBLISHER')).status).toBe(201);
    expect((await api('/governance/redirects', 'POST', { source: to, destination: from, statusCode: 308 }, 'PUBLISHER')).status).toBe(400);
    expect((await publicGet(`/redirect?path=${from}`)).data.destination).toBe(to);
});
test('role revocation applies to existing tokens and audit history is immutable', async () => {
    const editor = session.admins.find((a: any) => a.role === 'EDITOR');
    expect((await api(`/governance/roles/${editor.id}`, 'PUT', { role: 'OWNER' }, 'EDITOR')).status).toBe(403);
    await db.platformAdmin.update({ where: { id: editor.id }, data: { isActive: false } });
    expect((await api('/pages', 'GET', undefined, 'EDITOR')).status).toBe(403);
    await db.platformAdmin.update({ where: { id: editor.id }, data: { isActive: true } });
    const event = await db.cmsActivity.findFirstOrThrow();
    await expect(Promise.resolve(db.cmsActivity.update({ where: { id: event.id }, data: { note: 'Tampered' } }))).rejects.toThrow('CMS activity is immutable');
});
test('expired publishing access fails a scheduled job; reviewed retry recovers once', async () => {
    const saved = await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: page.draftVersion, title: page.title, content: draft('QA_RECOVERED_SCHEDULE'), seo }, 'EDITOR');
    expect(saved.status).toBe(200);
    page = saved.data;
    const target = `page:${page.slug}`;
    const previous = (await publicGet(`/${page.slug}`)).data.version;
    for (const [decision, role] of [['submit', 'EDITOR'], ['approve', 'PUBLISHER']])
        expect((await api('/governance/review', 'POST', { target, version: page.draftVersion, decision }, role)).status).toBe(200);
    const scheduled = await api('/governance/schedule', 'POST', { target, version: page.draftVersion, dueAt: new Date(Date.now() + 60000).toISOString() }, 'PUBLISHER');
    expect(scheduled.status).toBe(201);
    await db.cmsPublicationJob.update({ where: { id: scheduled.data.id }, data: { dueAt: new Date(0) } });
    const publisher = session.admins.find((a: any) => a.role === 'PUBLISHER');
    try {
        await db.platformAdmin.update({ where: { id: publisher.id }, data: { isActive: false } });
        await runCmsWorker();
    }
    finally {
        await db.platformAdmin.update({ where: { id: publisher.id }, data: { isActive: true } });
    }
    let job = await db.cmsPublicationJob.findUniqueOrThrow({ where: { id: scheduled.data.id } });
    expect(job.state).toBe('FAILED');
    expect(job.error).toContain('revoked');
    expect((await publicGet(`/${page.slug}`)).data.version).toBe(previous);
    expect((await api(`/governance/jobs/${job.id}/retry`, 'POST', {}, 'EDITOR')).status).toBe(403);
    expect((await api(`/governance/jobs/${job.id}/retry`, 'POST', {}, 'PUBLISHER')).status).toBe(200);
    await runCmsWorker();
    await runCmsWorker();
    job = await db.cmsPublicationJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(job.state).toBe('COMPLETED');
    expect(job.attempts).toBe(2);
    expect((await publicGet(`/${page.slug}`)).data.content.hero.heading).toBe('QA_RECOVERED_SCHEDULE');
    expect(await db.cmsActivity.count({ where: { target, version: page.draftVersion, action: 'scheduled.publish' } })).toBe(1);
}, 30000);
test('saving after scheduling cancels the obsolete version and removes approval', async () => {
    const target = `page:${page.slug}`;
    const scheduled = await api('/governance/schedule', 'POST', { target, version: page.draftVersion, dueAt: new Date(Date.now() + 60000).toISOString() }, 'PUBLISHER');
    expect(scheduled.status).toBe(201);
    const saved = await api(`/pages/${page.slug}/draft`, 'PUT', { expectedVersion: page.draftVersion, title: page.title, content: draft('QA_NEW_UNAPPROVED_DRAFT'), seo }, 'EDITOR');
    expect(saved.status).toBe(200);
    page = saved.data;
    expect((await db.cmsPublicationJob.findUniqueOrThrow({ where: { id: scheduled.data.id } })).state).toBe('CANCELLED');
    expect(await db.cmsReview.findUnique({ where: { target } })).toBeNull();
    expect((await api(`/governance/jobs/${scheduled.data.id}/retry`, 'POST', {}, 'PUBLISHER')).status).toBe(409);
    expect((await publicGet(`/${page.slug}`)).data.content.hero.heading).toBe('QA_RECOVERED_SCHEDULE');
});
test('cache failure is visible without losing publication; authorized retry delivers', async () => {
    const delivery = await db.cmsDelivery.create({ data: { target: `qa-recovery:${stamp}`, version: 1, attempts: 4, createdAt: new Date(0) } });
    const origin = process.env.CMS_REVALIDATION_URL;
    const failing = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response('Unavailable', { status: 503 }) });
    try {
        process.env.CMS_REVALIDATION_URL = `http://127.0.0.1:${failing.port}/`;
        await runCmsWorker();
    }
    finally {
        process.env.CMS_REVALIDATION_URL = origin;
        failing.stop(true);
    }
    let row = await db.cmsDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    expect(row.state).toBe('FAILED');
    expect(row.error).toContain('503');
    expect(row.attempts).toBe(5);
    expect((await publicGet(`/${page.slug}`)).data.content.hero.heading).toBe('QA_RECOVERED_SCHEDULE');
    expect((await api(`/governance/deliveries/${row.id}/retry`, 'POST', {}, 'EDITOR')).status).toBe(403);
    expect((await api(`/governance/deliveries/${row.id}/retry`, 'POST', {}, 'PUBLISHER')).status).toBe(200);
    await runCmsWorker();
    row = await db.cmsDelivery.findUniqueOrThrow({ where: { id: row.id } });
    expect(row.state).toBe('DELIVERED');
    expect(row.attempts).toBe(6);
    expect(row.error).toBeNull();
    expect(row.deliveredAt).not.toBeNull();
    expect((await api(`/governance/deliveries/${row.id}/retry`, 'POST', {}, 'PUBLISHER')).status).toBe(409);
}, 30000);
test('last Owner cannot be demoted, deactivated or deleted', async () => {
    const owner = session.admins.find((a: any) => a.role === 'OWNER');
    const others = await db.platformAdmin.findMany({ where: { id: { not: owner.id }, cmsRole: 'OWNER', isActive: true }, select: { id: true } });
    try {
        await db.platformAdmin.updateMany({ where: { id: { in: others.map(a => a.id) } }, data: { isActive: false } });
        expect((await api(`/governance/roles/${owner.id}`, 'PUT', { role: 'EDITOR' })).status).toBe(409);
        for (const method of ['PUT', 'DELETE']) {
            const response = await fetch(`${base}/api/platform/admins/${owner.id}`, { method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' }, body: method === 'PUT' ? JSON.stringify({ isActive: false }) : undefined });
            expect(response.status).toBe(409);
        }
    }
    finally {
        await db.platformAdmin.updateMany({ where: { id: { in: others.map(a => a.id) } }, data: { isActive: true } });
    }
});
test('website serves published SEO, applies redirects, and authenticates cache refresh', async () => {
    const html = await (await fetch(`http://127.0.0.1:3313${route}`)).text();
    expect(html).toContain('<title>CMS QA');
    expect(html).not.toContain('Unpublished SEO marker');
    expect(html).not.toContain('QA_NEW_UNAPPROVED_DRAFT');
    const redirect = await fetch(`http://127.0.0.1:3313/cms-qa-old-${stamp}`, { redirect: 'manual' });
    expect(redirect.status).toBe(308);
    expect(new URL(redirect.headers.get('location')!, 'http://127.0.0.1:3313').href).toBe(`http://127.0.0.1:3313/cms-qa-new-${stamp}`);
    expect((await fetch('http://127.0.0.1:3313/api/cms-revalidate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status).toBe(401);
    expect((await fetch('http://127.0.0.1:3313/api/cms-revalidate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.cacheSecret}` }, body: '{}' })).status).toBe(400);
}, 30000);
afterAll(async () => { await db.$disconnect(); });

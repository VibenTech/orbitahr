import { PrismaClient, type Prisma } from '../packages/prisma-master/client';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import copy from '../apps/admin-web/lib/cms-original-copy.json';

// Repair only known untouched imported defaults, never customized editor copy.
const targets = [
  { route: '/use-cases', template: 'use-cases', keys: ['copy-2575a0aa7f0a', 'copy-31de8569546a'] },
  { route: '/pricing', template: 'pricing', keys: ['copy-2524a14a9207', 'copy-9c4b589c9b76', 'copy-464fc8a6f78e'] },
];
const registry = copy as Record<string, Record<string, { text: string }>>;
const db = new PrismaClient();
try {
  if (!['localhost', '127.0.0.1'].includes(new URL(process.env.MASTER_DATABASE_URL ?? '').hostname)) throw Error('Local database only');
  const plan = [];
  for (const target of targets) {
    const row = await db.cmsPage.findUniqueOrThrow({ where: { route: target.route }, include: { revisions: true } });
    const content = structuredClone(row.draftContent) as any;
    let count = 0;
    for (const key of target.keys) {
      const after = registry[target.template]![key]!.text;
      const before = after.replaceAll("'", '&apos;');
      for (const section of content.sections) for (const item of section.items ?? []) if (item.id === key && item.body === before) { item.body = after; count++; }
    }
    if (!count) continue;
    if (row.status !== 'PUBLISHED' || row.draftVersion !== row.publishedVersion || row.title !== row.publishedTitle || !isDeepStrictEqual(row.draftContent, row.publishedContent) || !isDeepStrictEqual(row.draftSeo, row.publishedSeo)) throw Error(`${row.route}: unpublished edits; repair refused`);
    plan.push({ row, content: content as Prisma.InputJsonValue, count });
  }
  if (!process.argv.includes('--apply') || !plan.length) console.log(JSON.stringify({ mode: plan.length ? 'dry-run' : 'no-op', pages: plan.length, fields: plan.reduce((n,p)=>n+p.count,0) }));
  else {
    await mkdir('.local/cms-backups', { recursive: true, mode: 0o700 });
    const path = `.local/cms-backups/before-encoded-copy-${Date.now()}.json`;
    const backup = JSON.stringify(plan.map(p=>p.row));
    await writeFile(path, backup, { mode: 0o600, flag: 'wx' });
    await writeFile(path+'.sha256', createHash('sha256').update(backup).digest('hex'), { mode: 0o600 });
    if (await readFile(path,'utf8') !== backup) throw Error('Backup verification failed');
    await db.$transaction(async tx => {
      for (const { row, content } of plan) {
        const version = row.draftVersion + 1;
        const updated = await tx.cmsPage.updateMany({ where: { id: row.id, updatedAt: row.updatedAt, draftVersion: row.draftVersion, publishedVersion: row.publishedVersion }, data: { draftContent: content, publishedContent: content, draftVersion: version, publishedVersion: version, publishedAt: new Date(), updatedByAdminId: null, publishedByAdminId: null } });
        if (updated.count !== 1) throw Error('Concurrent update; repair rolled back');
        await tx.cmsPageRevision.create({ data: { pageId: row.id, version, title: row.title, content, seo: row.draftSeo as Prisma.InputJsonValue, changeNote: 'Repair entity-encoded imported defaults; preserve customized copy', createdById: null } });
        const target = `page:${row.slug}`;
        await tx.cmsReview.deleteMany({ where: { target } });
        await tx.cmsPublicationJob.updateMany({ where: { target, state: 'PENDING' }, data: { state: 'CANCELLED', error: 'Imported copy corrected; review current version' } });
        await tx.cmsActivity.create({ data: { actorId: null, action: 'migration.copy.decode', target, version } });
        await tx.cmsDelivery.create({ data: { target, version } });
      }
    }, { isolationLevel: 'Serializable' });
    console.log(JSON.stringify({ mode: 'applied', backup: path, pages: plan.length, fields: plan.reduce((n,p)=>n+p.count,0) }));
  }
} finally { await db.$disconnect(); }

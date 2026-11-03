import { PrismaClient } from '../packages/prisma-master/client';
import { mkdir, writeFile, chmod } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { hasFixedWebsiteLayout } from '../apps/admin-web/lib/cms-layout-policy';
import { withOriginalLayoutCopy, missingOriginalContentFields } from '../apps/admin-web/lib/cms-original-content';
import type { CmsContent } from '../apps/admin-web/lib/api';
import type { Prisma } from '../packages/prisma-master/client';

const apply = process.argv.includes('--apply');
const prisma = new PrismaClient();
try {
  const url = new URL(process.env.MASTER_DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname)) throw new Error('This import is restricted to the local database.');
  const rows = await prisma.cmsPage.findMany({include: {revisions: {orderBy: {version:'asc'}}}, orderBy: {route:'asc'}});
  const plan = rows.filter(row => hasFixedWebsiteLayout(row.route)).flatMap(row => {
    const content = row.draftContent as unknown as CmsContent;
    const missing = missingOriginalContentFields(content, row.route);
    const publishedMissing = row.publishedContent ? missingOriginalContentFields(row.publishedContent as unknown as CmsContent, row.route) : [];
    if (!missing.length && !publishedMissing.length) return [];
    if (row.status !== 'PUBLISHED' || row.draftVersion !== row.publishedVersion || !isDeepStrictEqual(row.draftContent,row.publishedContent) || !isDeepStrictEqual(row.draftSeo,row.publishedSeo) || row.title !== row.publishedTitle) throw new Error(`${row.route}: unpublished changes or publication mismatch; refusing to publish them.`);
    const next = withOriginalLayoutCopy(structuredClone(content), row.route);
    if (missingOriginalContentFields(next,row.route).length) throw new Error(`${row.route}: import cannot fill every missing field`);
    if (!isDeepStrictEqual(next.hero,content.hero) || !isDeepStrictEqual(next.pricing,content.pricing)) throw new Error(`${row.route}: existing hero/pricing changed`);
    for (const section of content.sections) {
      const after = next.sections.find(s => s.id === section.id);
      if (!section.id.startsWith('original-layout-copy') && !isDeepStrictEqual(section,after)) throw new Error(`${row.route}: existing section changed: ${section.id}`);
      for (const item of section.items ?? []) if (!next.sections.some(s => s.items?.some(i=>isDeepStrictEqual(i,item)))) throw new Error(`${row.route}: existing item changed`);
    }
    if (next.sections.length > 40 || next.sections.some(s => (s.items?.length ?? 0)>60)) throw new Error(`${row.route}: API section limits exceeded`);
    return [{row,next,missingFields:missing.length}];
  });
  const summary = {pages:plan.length,missingFields:plan.reduce((n,p)=>n+p.missingFields,0),routes:plan.map(p=>p.row.route)};
  if (!apply || !plan.length) {console.log(JSON.stringify({mode:apply?'no-op':'dry-run',...summary},null,2));}
  else {
    const directory=resolve('.local/cms-backups');await mkdir(directory,{recursive:true,mode:0o700});await chmod(directory,0o700);
    const stamp=new Date().toISOString().replace(/[:.]/g,'-');
    const backup=resolve(directory,`before-original-content-${stamp}.json`);
    const data=JSON.stringify({createdAt:new Date().toISOString(),purpose:'Before authorized original-copy import/publication',pages:rows},null,2);
    await writeFile(backup,data,{mode:0o600,flag:'wx'});
    await writeFile(backup+'.sha256',createHash('sha256').update(data).digest('hex')+'\n',{mode:0o600,flag:'wx'});
    await prisma.$transaction(async tx=>{
      for (const {row,next}of plan) {
        const current=await tx.cmsPage.findUniqueOrThrow({where:{id:row.id}});
        if (current.updatedAt.getTime()!==row.updatedAt.getTime() || !isDeepStrictEqual(current.draftContent,row.draftContent) || !isDeepStrictEqual(current.publishedContent,row.publishedContent)) throw new Error(`${row.route}: concurrent change; entire import rolled back`);
        const version=row.draftVersion+1;
        const content=next as unknown as Prisma.InputJsonValue;
        const changed=await tx.cmsPage.updateMany({where:{id:row.id,draftVersion:row.draftVersion,publishedVersion:row.publishedVersion,updatedAt:row.updatedAt,status:'PUBLISHED'},data:{draftContent:content,publishedContent:content,draftVersion:version,publishedVersion:version,publishedAt:new Date(),updatedByAdminId:null,publishedByAdminId:null}});
        if(changed.count!==1)throw new Error(`${row.route}: version conflict; entire import rolled back`);
        await tx.cmsPageRevision.create({data:{pageId:row.id,version,title:row.title,content,seo:row.draftSeo as Prisma.InputJsonValue,changeNote:'Imported missing original website content; published by authorized local migration',createdById:null}});
        const target = `page:${row.slug}`;
        await tx.cmsActivity.create({data:{actorId:null,action:'migration.content.import',target,version}});
        await tx.cmsDelivery.create({data:{target,version}});
      }
    },{isolationLevel:'Serializable',timeout:60000,maxWait:10000});
    console.log(JSON.stringify({mode:'applied',backup,...summary},null,2));
  }
} catch(error){console.error(error instanceof Error?error.message:'CMS import failed');process.exitCode=1;}finally{await prisma.$disconnect();}

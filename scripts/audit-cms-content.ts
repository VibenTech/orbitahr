import { PrismaClient } from '../packages/prisma-master/client';
import type { CmsContent } from '../apps/admin-web/lib/api';
import { missingOriginalContentFields } from '../apps/admin-web/lib/cms-original-content';
import { hasFixedWebsiteLayout } from '../apps/admin-web/lib/cms-layout-policy';

// Read-only: this command never seeds, saves, or publishes content.
const prisma = new PrismaClient();
try {
  const pages = await prisma.cmsPage.findMany({
    where: { status: { not: 'ARCHIVED' } },
    select: { route: true, draftContent: true, publishedContent: true },
  });
  const report = pages.filter(page => hasFixedWebsiteLayout(page.route)).map(page => ({
    route: page.route,
    missingDraftFields: missingOriginalContentFields(page.draftContent as unknown as CmsContent, page.route),
    missingPublishedFields: page.publishedContent ? missingOriginalContentFields(page.publishedContent as unknown as CmsContent, page.route) : null,
  }));
  console.log(JSON.stringify({ pages: report.length, missingDraftFields: report.reduce((count, page) => count + page.missingDraftFields.length, 0), missingPublishedFields: report.reduce((count, page) => count + (page.missingPublishedFields?.length ?? 0), 0), unpublishedPages: report.filter(page => page.missingPublishedFields === null).length, results: report }, null, 2));
  if (report.some(page => page.missingDraftFields.length || page.missingPublishedFields === null || page.missingPublishedFields.length)) process.exitCode = 1;
} catch {
  console.error('CMS content audit could not connect to the configured master database. No content was changed.');
  process.exitCode = 2;
} finally {
  await prisma.$disconnect();
}

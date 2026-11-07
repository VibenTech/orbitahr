import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/master-client';
import { masterPrisma } from '../db';
import { governedHandler, requireCmsRead } from '../services/cmsGovernance';
import { governance } from './cmsGovernance';
import { normalizeSiteChromeAccessibility, type CmsNavigation, type CmsFooter } from '../../../../apps/admin-web/lib/site-chrome';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformPermission } from '../middleware/requirePlatformPermission';
import { platformFail, platformOk } from '../utils/platformJson';
import { cmsMediaStorage } from '../services/cmsMediaStorage';

const admin = Router();
admin.use(requirePlatformAuth);
admin.use(requirePlatformPermission('cms.access'));
admin.use(requireCmsRead);
admin.use('/governance', governance);

const fixedPages = [
  { slug: 'home', route: '/', title: 'Home', template: 'home' },
  { slug: 'pricing', route: '/pricing', title: 'Pricing', template: 'pricing' },
  { slug: 'about', route: '/about', title: 'About', template: 'about' },
  { slug: 'products', route: '/products', title: 'Platform', template: 'platform' },
  { slug: 'use-cases', route: '/use-cases', title: 'Solutions', template: 'solutions' },
  { slug: 'integrations', route: '/integrations', title: 'Integrations', template: 'listing' },
  { slug: 'blog', route: '/blog', title: 'Blog', template: 'blog-index' },
  { slug: 'changelog', route: '/changelog', title: 'Product updates', template: 'listing' },
  { slug: 'security', route: '/security', title: 'Security', template: 'standard' },
  { slug: 'press', route: '/press', title: 'Press', template: 'standard' },
  { slug: 'contact', route: '/contact', title: 'Contact', template: 'contact' },
  { slug: 'demo', route: '/demo', title: 'Book a demo', template: 'demo' },
  { slug: 'privacy', route: '/privacy', title: 'Privacy Policy', template: 'legal' },
  { slug: 'terms', route: '/terms', title: 'Terms of Service', template: 'legal' },
  { slug: 'cookies', route: '/cookies', title: 'Cookie Policy', template: 'legal' },
  { slug: 'gdpr', route: '/gdpr', title: 'GDPR', template: 'legal' },
] as const;

const productSlugs = [
  'employee-directory', 'org-chart', 'document-vault', 'asset-management', 'global-compliance', 'live-dashboard',
  'employee-self-service', 'team-view', 'attendance', 'leave-management', 'shift-scheduling', 'timesheets',
  'qr-biometric', 'overtime-approval', 'payroll', 'expense-management', 'benefits', 'leave-encashment',
  'payslip-generation', 'multi-currency-support', 'tax-compliance', 'performance-reviews', 'okr-tracking',
  'succession-planning', 'workforce-planning', 'wellness', 'pulse-surveys', 'disciplinary-actions',
  'recognition-badges', 'job-postings', 'applicant-tracking', 'interview-scheduling', 'offer-letter-automation',
  'onboarding-tasks', 'employee-offboarding', 'project-management', 'task-management', 'internal-messaging',
  'company-announcements', 'knowledge-base-soon', 'hr-analytics', 'custom-report-builder', 'audit-logs',
  'system-configuration', 'multi-tenancy', 'webhooks-api',
] as const;

const starterPages = [
  ...fixedPages,
  ...productSlugs.map((slug) => ({ slug, route: `/products/${slug}`, title: slug.split('-').map((word) => word[0]?.toUpperCase() + word.slice(1)).join(' '), template: 'product' })),
];

const textField = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;
const safeInternalUrl = (value: string) => value === '' || (value.startsWith('/') && !value.startsWith('//'));
const siteOrigin = (process.env['PUBLIC_SITE_URL'] ?? 'https://orbitahr.app').replace(/\/+$/, '');
const safeCanonicalUrl = (value: string) => {
  if (safeInternalUrl(value)) return true;
  try { return new URL(value).origin === new URL(siteOrigin).origin; }
  catch { return false; }
};
const safeImageUrl = (value: string) => {
  if (value === '' || (value.startsWith('/') && !value.startsWith('//'))) return true;
  try { return new URL(value).protocol === 'https:'; }
  catch { return false; }
};

const DEFAULT_CRAWLER_SETTINGS = {
  robotsGroups: [
    { userAgent: '*', allow: ['/'], disallow: ['/api/', '/_next/', '/dashboard/', '/admin/', '/tenant/', '/auth/', '/*.json$', '/*/settings'] },
    { userAgent: 'GPTBot', allow: [], disallow: ['/'] },
    { userAgent: 'CCBot', allow: [], disallow: ['/'] },
    { userAgent: 'Google-Extended', allow: ['/'], disallow: [] },
  ],
  llmsTitle: 'OrbitaHR',
  llmsDescription: 'OrbitaHR brings HR, attendance, leave, payroll, and people operations together in one connected workspace.',
  llmsLinks: [
    { label: 'Platform', href: '/products', description: 'Explore the OrbitaHR platform.' },
    { label: 'Pricing', href: '/pricing', description: 'Review plans and pricing.' },
    { label: 'About', href: '/about', description: 'Learn about OrbitaHR.' },
  ],
  includePublishedPages: true,
};

const DEFAULT_CMS_THEME = {
  colors: { primary: '#098A9E', accent: '#040B32', lightBackground: '#FFFFFF', lightSurface: '#FFFFFF', lightText: '#040B32', lightMuted: '#59617B', lightBorder: '#D7DAE3', darkPrimary: '#21A2B4', darkBackground: '#040B32', darkSurface: '#0B1430', darkText: '#FFFFFF', darkMuted: '#B2B9CC', darkBorder: '#263453' },
  typography: { bodyFont: 'Inter', headingFont: 'DM Serif Display', bodySize: 16, bodyLineHeight: 1.65, headingLineHeight: 1.12, h1Size: 60, h2Size: 32 },
  layout: { contentWidth: 1280, sectionSpacing: 80, cardPadding: 24, cardRadius: 16, buttonRadius: 10, buttonHeight: 44 },
};

function validCmsTheme(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const theme = value as Record<string, any>;
  const colors = theme.colors;
  const typography = theme.typography;
  const layout = theme.layout;
  const colorKeys = Object.keys(DEFAULT_CMS_THEME.colors);
  if (!colors || !typography || !layout || !colorKeys.every((key) => typeof colors[key] === 'string' && /^#[0-9a-fA-F]{6}$/.test(colors[key]))) return false;
  if (!['Inter', 'Arial', 'system-ui'].includes(typography.bodyFont) || !['DM Serif Display', 'Georgia', 'Inter'].includes(typography.headingFont)) return false;
  const ranges: Record<string, [number, number]> = { bodySize: [12, 22], bodyLineHeight: [1.2, 2.2], headingLineHeight: [.9, 1.8], h1Size: [32, 88], h2Size: [22, 56] };
  if (!Object.entries(ranges).every(([key, [min, max]]) => Number.isFinite(typography[key]) && typography[key] >= min && typography[key] <= max)) return false;
  const layoutRanges: Record<string, [number, number]> = { contentWidth: [960, 1600], sectionSpacing: [32, 160], cardPadding: [12, 48], cardRadius: [0, 36], buttonRadius: [0, 28], buttonHeight: [36, 64] };
  return Object.entries(layoutRanges).every(([key, [min, max]]) => Number.isFinite(layout[key]) && layout[key] >= min && layout[key] <= max);
}

async function getOrCreateCmsTheme() {
  let row = await masterPrisma.cmsSiteTheme.findUnique({ where: { id: 'global' } });
  if (row) return row;
  const home = await masterPrisma.cmsPage.findUnique({ where: { slug: 'home' }, select: { publishedContent: true } });
  const homeTheme = (home?.publishedContent as Record<string, unknown> | null)?.theme;
  const theme = validCmsTheme(homeTheme) ? homeTheme : DEFAULT_CMS_THEME;
  return masterPrisma.cmsSiteTheme.create({ data: { id: 'global', draftTheme: theme as object, publishedTheme: theme as object, revisions: { create: { version: 1, theme: theme as object, changeNote: 'Initial site-wide theme' } } } });
}

const DEFAULT_CMS_NAVIGATION = { mainNavigationLabel: 'Main navigation', brandHomeLabel: 'OrbitaHR home', mobileMenuLabel: 'Main menu', mobileNavigationLabel: 'Mobile navigation', mobileMenuOpenLabel: 'Open navigation', mobileMenuCloseLabel: 'Close navigation', menus: [], pricingLabel: 'Pricing', pricingHref: '/pricing', ctaLabel: 'Book a Demo', ctaHref: '/demo', platformExploreLabel: 'Explore the platform', platformExploreHref: '/products' };
const DEFAULT_CMS_FOOTER = { navigationLabel: 'Footer', socialNavigationLabel: 'Follow OrbitaHR', legalNavigationLabel: 'Legal', socialExternalLinkSuffix: '(opens in a new tab)', description: '', socialHeading: 'Follow us', copyrightText: 'All rights reserved.', groups: [], socialLinks: [], legalLinks: [] };

function validSiteNavigation(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const nav = value as Record<string, any>;
  const brandLogoUrl = nav.brandLogoUrl ?? '';
  const brandLogoAlt = nav.brandLogoAlt ?? 'OrbitaHR';
  if (!textField(brandLogoUrl, 500) || !safeImageUrl(brandLogoUrl) || !textField(brandLogoAlt, 300)) return false;
  if (!['mainNavigationLabel', 'brandHomeLabel', 'mobileMenuLabel', 'mobileNavigationLabel', 'mobileMenuOpenLabel', 'mobileMenuCloseLabel'].every((key) => textField(nav[key], 100) && nav[key].trim()) || !textField(nav.pricingLabel, 80) || !nav.pricingLabel.trim() || !safeInternalUrl(nav.pricingHref) || !textField(nav.ctaLabel, 100) || !nav.ctaLabel.trim() || !safeInternalUrl(nav.ctaHref) || !textField(nav.platformExploreLabel, 100) || !nav.platformExploreLabel.trim() || !safeInternalUrl(nav.platformExploreHref) || !Array.isArray(nav.menus) || nav.menus.length > 8) return false;
  const ids = new Set<string>();
  return nav.menus.every((menu: any) => {
    if (!menu || typeof menu !== 'object' || !textField(menu.id, 60) || !/^[A-Za-z0-9-]+$/.test(menu.id) || ids.has(menu.id) || !textField(menu.label, 80) || !Array.isArray(menu.groups) || menu.groups.length > 10) return false;
    ids.add(menu.id);
    return menu.groups.every((group: any) => group && typeof group === 'object' && textField(group.heading, 100) && Array.isArray(group.items) && group.items.length <= 30 && group.items.every((item: any) => item && typeof item === 'object' && textField(item.label, 100) && textField(item.description, 240) && textField(item.href, 500) && safeInternalUrl(item.href) && textField(item.icon, 60)));
  });
}

function validSiteFooter(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const footer = value as Record<string, any>;
  if (!['navigationLabel', 'socialNavigationLabel', 'legalNavigationLabel'].every((key) => textField(footer[key], 100) && footer[key].trim()) || !textField(footer.socialExternalLinkSuffix, 100) || !textField(footer.description, 500) || !textField(footer.socialHeading, 80) || !textField(footer.copyrightText, 160) || !Array.isArray(footer.groups) || footer.groups.length > 12 || !Array.isArray(footer.socialLinks) || footer.socialLinks.length > 12 || !Array.isArray(footer.legalLinks) || footer.legalLinks.length > 20) return false;
  const linksValid = (links: unknown, social = false) => Array.isArray(links) && links.every((link) => link && typeof link === 'object' && textField(link.label, 100) && textField(link.href, 500) && (social ? /^https:\/\//.test(link.href) && textField(link.icon, 60) : safeInternalUrl(link.href)));
  return footer.groups.every((group: any) => group && typeof group === 'object' && textField(group.heading, 100) && linksValid(group.links)) && linksValid(footer.legalLinks) && linksValid(footer.socialLinks, true);
}

async function getOrCreateCmsSiteChrome() {
  const existing = await masterPrisma.cmsSiteChrome.findUnique({ where: { id: 'global' } });
  if (existing) {
    const draft = normalizeSiteChromeAccessibility(existing.draftNavigation as unknown as CmsNavigation, existing.draftFooter as unknown as CmsFooter);
    const published = normalizeSiteChromeAccessibility(existing.publishedNavigation as unknown as CmsNavigation, existing.publishedFooter as unknown as CmsFooter);
    return { ...existing, draftNavigation: draft.navigation as unknown as Prisma.JsonValue, draftFooter: draft.footer as unknown as Prisma.JsonValue, publishedNavigation: published.navigation as unknown as Prisma.JsonValue, publishedFooter: published.footer as unknown as Prisma.JsonValue };
  }
  const home = await masterPrisma.cmsPage.findUnique({ where: { slug: 'home' }, select: { publishedContent: true, draftContent: true } });
  const published = (home?.publishedContent ?? home?.draftContent ?? {}) as Record<string, unknown>;
  const navigation = validSiteNavigation(published.navigation) ? published.navigation : DEFAULT_CMS_NAVIGATION;
  const footer = validSiteFooter(published.footer) ? published.footer : DEFAULT_CMS_FOOTER;
  const navigationJson = navigation as Prisma.InputJsonValue;
  const footerJson = footer as Prisma.InputJsonValue;
  return masterPrisma.cmsSiteChrome.create({ data: { id: 'global', draftNavigation: navigationJson, draftFooter: footerJson, publishedNavigation: navigationJson, publishedFooter: footerJson, revisions: { create: { version: 1, navigation: navigationJson, footer: footerJson, changeNote: 'Initial global header and footer' } } } });
}

const blogDraftFields = ['title', 'excerpt', 'body', 'author', 'category', 'coverImageUrl', 'coverImageAlt', 'seoTitle', 'seoDescription'] as const;
function validBlogDraft(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const draft = value as Record<string, unknown>;
  const limits: Record<string, number> = { title: 180, excerpt: 500, body: 80000, author: 120, category: 100, coverImageUrl: 1000, coverImageAlt: 300, seoTitle: 70, seoDescription: 320 };
  if (!blogDraftFields.every((key) => textField(draft[key], limits[key]!))) return false;
  if (['title', 'author', 'category', 'coverImageAlt', 'seoTitle'].some((key) => /[\r\n]/.test(draft[key] as string)) || /[\r\n]/.test(draft.seoDescription as string)) return false;
  if (!draft.title || !(draft.title as string).trim() || !draft.body || !(draft.body as string).trim()) return false;
  if (draft.coverImageUrl && !safeImageUrl(draft.coverImageUrl as string)) return false;
  if (!Array.isArray(draft.tags) || draft.tags.length > 20 || !draft.tags.every((tag) => textField(tag, 40) && !/[\r\n]/.test(tag))) return false;
  if (typeof draft.noIndex !== 'boolean') return false;
  return true;
}

function validSlug(value: string) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120; }

function safePreviewDocument(value: unknown, key = '', depth = 0): boolean {
  if (depth > 12) return false;
  if (typeof value === 'string') {
    if (value.length > 80000) return false;
    if (['href', 'ctaHref', 'imageUrl', 'openGraphImageUrl', 'twitterImageUrl', 'canonicalUrl'].includes(key)) return key === 'canonicalUrl' ? safeCanonicalUrl(value) : safeImageUrl(value);
    return true;
  }
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return true;
  if (Array.isArray(value)) return value.length <= 200 && value.every((item) => safePreviewDocument(item, key, depth + 1));
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).every(([childKey, child]) => safePreviewDocument(child, childKey, depth + 1));
}

async function ensureStarterPages() {
  await masterPrisma.cmsPage.createMany({
    data: starterPages.map((page) => ({
      ...page,
      draftContent: { hero: { heading: '', description: '' }, sections: [] },
      draftSeo: { title: page.title, description: '', canonicalUrl: '', noIndex: false },
    })),
    skipDuplicates: true,
  });
  const initialPages = await masterPrisma.cmsPage.findMany({ where: { draftVersion: 1 }, select: { id: true, title: true } });
  await masterPrisma.cmsPageRevision.createMany({
    data: initialPages.map((page) => ({
      pageId: page.id, version: 1,
      content: { hero: { heading: '', description: '' }, sections: [] },
      seo: { title: page.title, description: '', canonicalUrl: '', noIndex: false },
      title: page.title, changeNote: 'Initial draft',
    })),
    skipDuplicates: true,
  });
}

admin.get('/blog/posts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const posts = await masterPrisma.cmsBlogPost.findMany({ orderBy: { updatedAt: 'desc' }, select: { id: true, slug: true, publishedSlug: true, status: true, draft: true, draftVersion: true, publishedVersion: true, publishedAt: true, updatedAt: true } });
    platformOk(res, posts);
  } catch (error) { next(error); }
});

admin.post('/blog/posts', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const draft = body.draft;
    if (!validSlug(slug)) return platformFail(res, 400, 'Use a lowercase post URL such as hr-workforce-planning');
    if (!validBlogDraft(draft)) return platformFail(res, 400, 'Add a title, body, tags, and valid search metadata before saving');
    if (await masterPrisma.cmsBlogPost.findFirst({ where: { OR: [{ slug }, { publishedSlug: slug }] }, select: { id: true } })) return platformFail(res, 409, 'That blog URL is already in use');
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const created = await masterPrisma.$transaction(async (tx) => {
      const post = await tx.cmsBlogPost.create({ data: { slug, draft: draft as Prisma.InputJsonValue, createdById: adminId, updatedById: adminId } });
      await tx.cmsBlogRevision.create({ data: { postId: post.id, version: 1, slug, snapshot: draft as Prisma.InputJsonValue, changeNote: 'Post created', createdById: adminId } });
      return post;
    });
    platformOk(res, created, 201);
  } catch (error) { next(error); }
}));

admin.get('/blog/posts/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await masterPrisma.cmsBlogPost.findUnique({ where: { id: req.params['id'] }, include: { revisions: { orderBy: { version: 'desc' }, take: 30, select: { id: true, version: true, slug: true, snapshot: true, changeNote: true, createdById: true, createdAt: true } } } });
    if (!post) return platformFail(res, 404, 'Blog post not found');
    platformOk(res, post);
  } catch (error) { next(error); }
});

admin.put('/blog/posts/:id/draft', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await masterPrisma.cmsBlogPost.findUnique({ where: { id: req.params['id'] } });
    if (!post) return platformFail(res, 404, 'Blog post not found');
    if (post.status === 'ARCHIVED') return platformFail(res, 409, 'Restore the archived post before editing');
    const body = req.body as Record<string, unknown>;
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (body.expectedVersion !== post.draftVersion) return platformFail(res, 409, 'This post changed since you opened it. Reload before saving.');
    if (!validSlug(slug) || !validBlogDraft(body.draft)) return platformFail(res, 400, 'Post URL or content is invalid');
    const duplicate = await masterPrisma.cmsBlogPost.findFirst({ where: { id: { not: post.id }, OR: [{ slug }, { publishedSlug: slug }] }, select: { id: true } });
    if (duplicate) return platformFail(res, 409, 'That blog URL is already in use');
    const version = post.draftVersion + 1;
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const saved = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsBlogPost.updateMany({ where: { id: post.id, draftVersion: post.draftVersion, status: { not: 'ARCHIVED' } }, data: { slug, draft: body.draft as object, draftVersion: version, updatedById: adminId } });
      if (changed.count !== 1) return null;
      await tx.cmsBlogRevision.create({ data: { postId: post.id, version, slug, snapshot: body.draft as object, changeNote: typeof body.changeNote === 'string' ? body.changeNote.slice(0, 200) : 'Draft updated', createdById: adminId } });
      return tx.cmsBlogPost.findUnique({ where: { id: post.id } });
    });
    if (!saved) return platformFail(res, 409, 'This post changed while saving. Reload and try again.');
    platformOk(res, saved);
  } catch (error) { next(error); }
}));

admin.post('/blog/posts/:id/publish', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await masterPrisma.cmsBlogPost.findUnique({ where: { id: req.params['id'] } });
    if (!post) return platformFail(res, 404, 'Blog post not found');
    if (post.status === 'ARCHIVED') return platformFail(res, 409, 'Restore the archived post before publishing it');
    if (!validBlogDraft(post.draft)) return platformFail(res, 400, 'The post needs a title and body before publishing');
    const duplicate = await masterPrisma.cmsBlogPost.findFirst({ where: { id: { not: post.id }, publishedSlug: post.slug }, select: { id: true } });
    if (duplicate) return platformFail(res, 409, 'That public URL is already used by another article');
    const updated = await masterPrisma.cmsBlogPost.updateMany({ where: { id: post.id, draftVersion: post.draftVersion }, data: { published: post.draft, publishedSlug: post.slug, publishedVersion: post.draftVersion, status: 'PUBLISHED', publishedAt: new Date() } });
    if (updated.count !== 1) return platformFail(res, 409, 'This post changed while publishing. Reload and try again.');
    platformOk(res, await masterPrisma.cmsBlogPost.findUnique({ where: { id: post.id } }));
  } catch (error) { next(error); }
}));

admin.post('/blog/posts/:id/archive', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const changed = await masterPrisma.cmsBlogPost.updateMany({ where: { id: req.params['id'] }, data: { status: 'ARCHIVED' } });
    if (!changed.count) return platformFail(res, 404, 'Blog post not found');
    platformOk(res, { archived: true });
  } catch (error) { next(error); }
}));

admin.post('/blog/posts/:id/restore', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await masterPrisma.cmsBlogPost.findUnique({ where: { id: req.params['id'] } });
    if (!post) return platformFail(res, 404, 'Blog post not found');
    const status = post.published && post.publishedVersion ? 'PUBLISHED' : 'DRAFT';
    const updated = await masterPrisma.cmsBlogPost.update({ where: { id: post.id }, data: { status }, include: { revisions: { orderBy: { version: 'desc' }, take: 30 } } });
    platformOk(res, updated);
  } catch (error) { next(error); }
}));

admin.post('/blog/posts/:id/revisions/:version/restore', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await masterPrisma.cmsBlogPost.findUnique({ where: { id: req.params['id'] } });
    if (!post) return platformFail(res, 404, 'Blog post not found');
    const version = Number(req.params['version']);
    if (!Number.isSafeInteger(version) || version < 1) return platformFail(res, 400, 'Revision number is invalid');
    const body = req.body as Record<string, unknown>;
    if (body.expectedVersion !== post.draftVersion) return platformFail(res, 409, 'This post changed since you opened it. Reload before restoring a revision.');
    const revision = await masterPrisma.cmsBlogRevision.findUnique({ where: { postId_version: { postId: post.id, version } } });
    if (!revision || !validSlug(revision.slug) || !validBlogDraft(revision.snapshot)) return platformFail(res, 404, 'Valid revision not found');
    const duplicate = await masterPrisma.cmsBlogPost.findFirst({ where: { id: { not: post.id }, OR: [{ slug: revision.slug }, { publishedSlug: revision.slug }] }, select: { id: true } });
    if (duplicate) return platformFail(res, 409, 'That post URL now belongs to another article. Change the URL before restoring this version.');
    const nextVersion = post.draftVersion + 1;
    const saved = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsBlogPost.updateMany({ where: { id: post.id, draftVersion: post.draftVersion }, data: { slug: revision.slug, draft: revision.snapshot as Prisma.InputJsonValue, draftVersion: nextVersion, status: post.publishedVersion ? 'PUBLISHED' : 'DRAFT' } });
      if (changed.count !== 1) return null;
      await tx.cmsBlogRevision.create({ data: { postId: post.id, version: nextVersion, slug: revision.slug, snapshot: revision.snapshot as Prisma.InputJsonValue, changeNote: `Restored from revision ${version}` } });
      return tx.cmsBlogPost.findUnique({ where: { id: post.id }, include: { revisions: { orderBy: { version: 'desc' }, take: 30 } } });
    });
    if (!saved) return platformFail(res, 409, 'This post changed while restoring. Reload and try again.');
    platformOk(res, saved);
  } catch (error) { next(error); }
}));

admin.get('/theme', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await getOrCreateCmsTheme();
    const revisions = await masterPrisma.cmsSiteThemeRevision.findMany({ where: { themeId: 'global' }, orderBy: { version: 'desc' }, take: 30 });
    platformOk(res, { theme: row.draftTheme, draftVersion: row.draftVersion, publishedTheme: row.publishedTheme, publishedVersion: row.publishedVersion, publishedAt: row.publishedAt, revisions });
  } catch (error) { next(error); }
});

admin.put('/theme/draft', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!Number.isSafeInteger(body.expectedVersion)) return platformFail(res, 400, 'Theme draft version is required');
    if (!validCmsTheme(body.theme)) return platformFail(res, 400, 'Theme values are invalid');
    const current = await getOrCreateCmsTheme();
    if (body.expectedVersion !== current.draftVersion) return platformFail(res, 409, 'Theme changed since you opened it. Reload before saving.');
    const version = current.draftVersion + 1;
    const saved = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsSiteTheme.updateMany({ where: { id: 'global', draftVersion: current.draftVersion }, data: { draftTheme: body.theme as object, draftVersion: version } });
      if (changed.count !== 1) return null;
      await tx.cmsSiteThemeRevision.create({ data: { themeId: 'global', version, theme: body.theme as object, changeNote: 'Saved theme draft' } });
      return tx.cmsSiteTheme.findUnique({ where: { id: 'global' } });
    });
    if (!saved) return platformFail(res, 409, 'Theme changed while saving. Reload and try again.');
    platformOk(res, { theme: saved.draftTheme, draftVersion: saved.draftVersion, publishedTheme: saved.publishedTheme, publishedVersion: saved.publishedVersion, publishedAt: saved.publishedAt });
  } catch (error) { next(error); }
}));

admin.post('/theme/publish', governedHandler(async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const current = await getOrCreateCmsTheme();
    const published = await masterPrisma.cmsSiteTheme.updateMany({ where: { id: 'global', draftVersion: current.draftVersion }, data: { publishedTheme: current.draftTheme as Prisma.InputJsonValue, publishedVersion: current.draftVersion, publishedAt: new Date() } });
    if (published.count !== 1) return platformFail(res, 409, 'Theme changed while publishing. Reload and try again.');
    const saved = await masterPrisma.cmsSiteTheme.findUniqueOrThrow({ where: { id: 'global' } });
    platformOk(res, { theme: saved.draftTheme, draftVersion: saved.draftVersion, publishedTheme: saved.publishedTheme, publishedVersion: saved.publishedVersion, publishedAt: saved.publishedAt });
  } catch (error) { next(error); }
}));

admin.get('/site-chrome', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await getOrCreateCmsSiteChrome();
    const revisions = await masterPrisma.cmsSiteChromeRevision.findMany({ where: { chromeId: 'global' }, orderBy: { version: 'desc' }, take: 30 });
    platformOk(res, { navigation: row.draftNavigation, footer: row.draftFooter, draftVersion: row.draftVersion, publishedVersion: row.publishedVersion, publishedAt: row.publishedAt, revisions });
  } catch (error) { next(error); }
});

admin.put('/site-chrome/draft', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!Number.isSafeInteger(body.expectedVersion)) return platformFail(res, 400, 'Header and footer draft version is required');
    if (!validSiteNavigation(body.navigation) || !validSiteFooter(body.footer)) return platformFail(res, 400, 'Header or footer content is invalid');
    const current = await getOrCreateCmsSiteChrome();
    if (body.expectedVersion !== current.draftVersion) return platformFail(res, 409, 'Header or footer changed since you opened it. Reload before saving.');
    const version = current.draftVersion + 1;
    const saved = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsSiteChrome.updateMany({ where: { id: 'global', draftVersion: current.draftVersion }, data: { draftNavigation: body.navigation as object, draftFooter: body.footer as object, draftVersion: version } });
      if (changed.count !== 1) return null;
      await tx.cmsSiteChromeRevision.create({ data: { chromeId: 'global', version, navigation: body.navigation as object, footer: body.footer as object, changeNote: 'Saved header and footer draft' } });
      return tx.cmsSiteChrome.findUnique({ where: { id: 'global' } });
    });
    if (!saved) return platformFail(res, 409, 'Header or footer changed while saving. Reload and try again.');
    platformOk(res, { navigation: saved.draftNavigation, footer: saved.draftFooter, draftVersion: saved.draftVersion, publishedVersion: saved.publishedVersion, publishedAt: saved.publishedAt });
  } catch (error) { next(error); }
}));

admin.post('/site-chrome/publish', governedHandler(async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const current = await getOrCreateCmsSiteChrome();
    const published = await masterPrisma.cmsSiteChrome.updateMany({ where: { id: 'global', draftVersion: current.draftVersion }, data: { publishedNavigation: current.draftNavigation as Prisma.InputJsonValue, publishedFooter: current.draftFooter as Prisma.InputJsonValue, publishedVersion: current.draftVersion, publishedAt: new Date() } });
    if (published.count !== 1) return platformFail(res, 409, 'Header or footer changed while publishing. Reload and try again.');
    const saved = await masterPrisma.cmsSiteChrome.findUniqueOrThrow({ where: { id: 'global' } });
    platformOk(res, { navigation: saved.draftNavigation, footer: saved.draftFooter, draftVersion: saved.draftVersion, publishedVersion: saved.publishedVersion, publishedAt: saved.publishedAt });
  } catch (error) { next(error); }
}));

admin.get('/crawler-settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await masterPrisma.cmsCrawlerSettings.findUnique({ where: { id: 'default' } });
    platformOk(res, row?.settings ?? DEFAULT_CRAWLER_SETTINGS);
  } catch (error) { next(error); }
});

admin.put('/crawler-settings', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = req.body as Record<string, unknown>;
    if (!Array.isArray(settings.robotsGroups) || settings.robotsGroups.length > 30) return platformFail(res, 400, 'Add up to 30 robots.txt user-agent groups');
    for (const [index, candidate] of settings.robotsGroups.entries()) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return platformFail(res, 400, `Robots group ${index + 1} is invalid`);
      const group = candidate as Record<string, unknown>;
      if (!textField(group.userAgent, 100) || !group.userAgent.trim() || /[\r\n]/.test(group.userAgent) || !Array.isArray(group.allow) || group.allow.length > 100 || !Array.isArray(group.disallow) || group.disallow.length > 100 || ![...group.allow, ...group.disallow].every((path) => textField(path, 300) && path.startsWith('/') && !/[\r\n]/.test(path))) return platformFail(res, 400, `Robots group ${index + 1} needs an agent and valid path rules`);
    }
    if (!textField(settings.llmsTitle, 160) || !settings.llmsTitle.trim() || /[\r\n]/.test(settings.llmsTitle) || !textField(settings.llmsDescription, 1000) || !Array.isArray(settings.llmsLinks) || settings.llmsLinks.length > 100) return platformFail(res, 400, 'AI discovery title, description, or links are invalid');
    for (const candidate of settings.llmsLinks) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return platformFail(res, 400, 'AI discovery links must be objects');
      const link = candidate as Record<string, unknown>;
      if (!textField(link.label, 120) || !link.label.trim() || /[\r\n]/.test(link.label) || !textField(link.href, 300) || !link.href.trim() || /[\r\n]/.test(link.href) || !safeInternalUrl(link.href) || !textField(link.description, 300) || /[\r\n]/.test(link.description)) return platformFail(res, 400, 'AI discovery links need a label, local path, and short description');
    }
    if (typeof settings.includePublishedPages !== 'boolean') return platformFail(res, 400, 'Choose whether published pages should be included in llms.txt');
    const row = await masterPrisma.cmsCrawlerSettings.upsert({ where: { id: 'default' }, create: { id: 'default', settings: settings as Prisma.InputJsonValue }, update: { settings: settings as Prisma.InputJsonValue } });
    platformOk(res, row.settings);
  } catch (error) { next(error); }
}));

admin.get('/media', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
    const assets = await masterPrisma.cmsMediaAsset.findMany({
      where: q ? { OR: [{ filename: { contains: q, mode: 'insensitive' } }, { altText: { contains: q, mode: 'insensitive' } }] } : undefined,
      orderBy: { createdAt: 'desc' }, take: 200,
      select: { id: true, filename: true, mimeType: true, sizeBytes: true, width: true, height: true, altText: true, createdAt: true },
    });
    platformOk(res, assets.map((asset) => ({ ...asset, url: `/api/public/content/media/${asset.id}`, previewUrl: `/api/platform/cms/media/${asset.id}/file` })));
  } catch (error) { next(error); }
});

admin.post('/media', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    const filename = typeof body.filename === 'string' ? body.filename.trim().replace(/[\\/\0]/g, '').slice(0, 180) : '';
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!filename || !match) return platformFail(res, 400, 'Choose a PNG, JPEG, WebP, or GIF image');
    const data = Buffer.from(match[2]!, 'base64');
    if (!data.length || data.length > 8 * 1024 * 1024) return platformFail(res, 413, 'Images must be smaller than 8 MB');
    const mime = match[1]!;
    const validSignature = mime === 'image/png' ? data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : mime === 'image/jpeg' ? data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
      : mime === 'image/webp' ? data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
      : data.toString('ascii', 0, 6) === 'GIF87a' || data.toString('ascii', 0, 6) === 'GIF89a';
    if (!validSignature) return platformFail(res, 400, 'The image contents do not match the selected image type');
    const altText = typeof body.altText === 'string' ? body.altText.slice(0, 300) : '';
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const id = randomUUID();
    const storageKey = cmsMediaStorage.isConfigured() ? `cms/${id}` : null;
    if (storageKey) {
      await cmsMediaStorage.put(storageKey, filename, mime, data);
      // governedHandler commits audit/outbox work after this handler returns. If that
      // transaction fails, remove the object so a rejected upload does not leak.
      res.once('finish', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          void cmsMediaStorage.delete(storageKey).catch((error) => console.error('[cms-media] failed to clean up rejected upload:', error));
        }
      });
    }
    const asset = await masterPrisma.cmsMediaAsset.create({ data: { id, filename, mimeType: mime, sizeBytes: data.length, altText, data: storageKey ? null : data, storageKey, createdByAdminId: adminId }, select: { id: true, filename: true, mimeType: true, sizeBytes: true, width: true, height: true, altText: true, createdAt: true } });
    platformOk(res, { ...asset, url: `/api/public/content/media/${asset.id}`, previewUrl: `/api/platform/cms/media/${asset.id}/file` }, 201);
  } catch (error) { next(error); }
}));

admin.get('/media/:id/file', async (req, res, next) => {
  try {
    const asset = await masterPrisma.cmsMediaAsset.findUnique({ where: { id: req.params['id'] }, select: { storageKey: true, data: true, mimeType: true } });
    if (!asset) return platformFail(res, 404, 'Image not found');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', asset.mimeType);
    if (asset.storageKey) {
      const stream = await cmsMediaStorage.get(asset.storageKey);
      stream.on('error', (error) => { if (res.headersSent) res.destroy(error); else next(error); });
      stream.pipe(res);
    } else if (asset.data) res.send(Buffer.from(asset.data));
    else platformFail(res, 404, 'Image data not found');
  } catch (error) { next(error); }
});

admin.put('/media/:id', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const altText = (req.body as Record<string, unknown>).altText;
    if (!textField(altText, 300)) return platformFail(res, 400, 'Alt text must be at most 300 characters');
    const asset = await masterPrisma.cmsMediaAsset.update({ where: { id: req.params['id'] }, data: { altText }, select: { id: true, filename: true, mimeType: true, sizeBytes: true, width: true, height: true, altText: true, createdAt: true } });
    platformOk(res, { ...asset, url: `/api/public/content/media/${asset.id}`, previewUrl: `/api/platform/cms/media/${asset.id}/file` });
  } catch (error) { next(error); }
}));

admin.delete('/media/:id', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params['id'];
    const references = [`/api/public/media/${id}`, `/api/public/content/media/${id}`];
    const [pages, posts, pageRevisions, blogRevisions, chromeRevisions, currentChrome] = await Promise.all([
      masterPrisma.cmsPage.findMany({ select: { draftContent: true, publishedContent: true, draftSeo: true, publishedSeo: true } }),
      masterPrisma.cmsBlogPost.findMany({ select: { draft: true, published: true } }),
      masterPrisma.cmsPageRevision.findMany({select:{content:true,seo:true}}),
      masterPrisma.cmsBlogRevision.findMany({select:{snapshot:true}}),
      masterPrisma.cmsSiteChromeRevision.findMany({select:{navigation:true,footer:true}}),
      masterPrisma.cmsSiteChrome.findUnique({ where: { id: 'global' }, select: { draftNavigation: true, publishedNavigation: true, draftFooter: true, publishedFooter: true } }),
    ]);
    if ([...pages.flatMap((page) => [page.draftContent, page.publishedContent, page.draftSeo, page.publishedSeo]), ...posts.flatMap((post) => [post.draft, post.published]), ...pageRevisions.flatMap(row=>[row.content,row.seo]), ...blogRevisions.map(row=>row.snapshot), ...chromeRevisions.flatMap(row=>[row.navigation,row.footer]), ...(currentChrome ? [currentChrome.draftNavigation, currentChrome.publishedNavigation, currentChrome.draftFooter, currentChrome.publishedFooter] : [])].some((value) => value && references.some(reference=>JSON.stringify(value).includes(reference)))) return platformFail(res, 409, 'This image is used by page or post content and cannot be removed yet');
    const asset = await masterPrisma.cmsMediaAsset.findUnique({ where: { id }, select: { storageKey: true } });
    if (!asset) return platformFail(res, 404, 'Image not found');
    const removed = await masterPrisma.cmsMediaAsset.deleteMany({ where: { id } });
    if (!removed.count) return platformFail(res, 404, 'Image not found');
    if (asset.storageKey) {
      // Delete the object only after the governance transaction commits.
      res.once('finish', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          void cmsMediaStorage.delete(asset.storageKey!).catch((error) => console.error('[cms-media] failed to remove object:', error));
        }
      });
    }
    platformOk(res, { removed: true });
  } catch (error) { next(error); }
}));

admin.get('/pages', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await ensureStarterPages();
    const pages = await masterPrisma.cmsPage.findMany({
      orderBy: [{ route: 'asc' }],
      select: {
        id: true, slug: true, route: true, title: true, template: true,
        status: true, draftVersion: true, publishedVersion: true,
        publishedAt: true, updatedAt: true,
      },
    });
    platformOk(res, pages);
  } catch (error) { next(error); }
});

admin.post('/pages', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    const title = typeof body.title === 'string' ? (body.title as string).trim() : '';
    const route = typeof body.route === 'string' ? body.route.trim() : '';
    if (title.length < 1 || title.length > 160) return platformFail(res, 400, 'Page title must contain between 1 and 160 characters');
    if (route.length < 2 || route.length > 200 || !route.startsWith('/') || route.startsWith('//') || route.endsWith('/') || !route.slice(1).split('/').every((part) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(part))) return platformFail(res, 400, 'Use a lowercase URL path such as /company/our-story');
    const reservedRoots = new Set(['products', 'blog', 'careers', 'api', 'admin', 'dashboard', 'auth']);
    if (await masterPrisma.cmsRedirect.findUnique({where:{source:route}}) || reservedRoots.has(route.split('/')[1] ?? '') || await masterPrisma.cmsPage.findUnique({ where: { route }, select: { id: true } })) return platformFail(res, 409, 'That URL is reserved or already managed by a page');
    const content = { hero: { heading: title, description: '' }, sections: [] };
    const seo = { title: `${title} | OrbitaHR`, description: '', canonicalUrl: `${siteOrigin}${route}`, noIndex: false, noFollow: false };
    const created = await masterPrisma.$transaction(async (tx) => {
      const page = await tx.cmsPage.create({ data: { slug: `custom-${randomUUID().replace(/-/g, '')}`, route, title, template: 'custom-page', draftContent: content, draftSeo: seo } });
      await tx.cmsPageRevision.create({ data: { pageId: page.id, version: 1, title, content, seo, changeNote: 'New custom page' } });
      return page;
    });
    platformOk(res, created, 201);
  } catch (error) { next(error); }
}));

admin.get('/pages/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = await masterPrisma.cmsPage.findUnique({
      where: { slug: req.params['slug'] },
      include: { revisions: { orderBy: { version: 'desc' }, take: 30, select: { id: true, version: true, title: true, changeNote: true, createdById: true, createdAt: true } } },
    });
    if (!page) return platformFail(res, 404, 'CMS page not found');
    platformOk(res, page);
  } catch (error) { next(error); }
});

admin.post('/pages/:slug/preview', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = await masterPrisma.cmsPage.findUnique({ where: { slug: req.params['slug'], status: { not: 'ARCHIVED' } }, select: { slug: true, route: true } });
    if (!page) return platformFail(res, 404, 'CMS page not found');
    const body = req.body as Record<string, unknown>;
    if (typeof body.title !== 'string' || !(body.title as string).trim() || body.title.length > 160 || !body.content || typeof body.content !== 'object' || Array.isArray(body.content) || !body.seo || typeof body.seo !== 'object' || Array.isArray(body.seo)) return platformFail(res, 400, 'Preview page content is invalid');
    if (!safePreviewDocument(body.content) || !safePreviewDocument(body.seo)) return platformFail(res, 400, 'Preview page contains an unsafe URL or oversized value');
    const token = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await masterPrisma.cmsPreviewGrant.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    const [theme, chrome] = await Promise.all([getOrCreateCmsTheme(), getOrCreateCmsSiteChrome()]);
    await masterPrisma.cmsPreviewGrant.create({ data: {
      token, pageSlug: page.slug, title: body.title, content: body.content as object, seo: body.seo as object,
      siteTheme: theme.draftTheme as Prisma.InputJsonValue,
      siteNavigation: chrome.draftNavigation as Prisma.InputJsonValue,
      siteFooter: chrome.draftFooter as Prisma.InputJsonValue,
      expiresAt,
    } });
    res.setHeader('Cache-Control', 'no-store');
    platformOk(res, { token, route: page.route, expiresAt });
  } catch (error) { next(error); }
}));

admin.put('/pages/:slug/draft', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = await masterPrisma.cmsPage.findUnique({ where: { slug: req.params['slug'] } });
    if (!page) return platformFail(res, 404, 'CMS page not found');
    if (page.status === 'ARCHIVED') return platformFail(res, 409, 'Archived pages must be restored before editing');
    const body = req.body as Record<string, unknown>;
    if (body.expectedVersion !== page.draftVersion) return platformFail(res, 409, 'This page changed since you opened it. Reload the draft before saving.');
    if (typeof body.title !== 'string' || (body.title as string).trim().length < 1 || (body.title as string).trim().length > 160) return platformFail(res, 400, 'Page title must contain between 1 and 160 characters');
    if (!body.content || typeof body.content !== 'object' || Array.isArray(body.content)) return platformFail(res, 400, 'Page content must be a structured object');
    if (!body.seo || typeof body.seo !== 'object' || Array.isArray(body.seo)) return platformFail(res, 400, 'SEO settings must be a structured object');
    const content = body.content as Record<string, unknown>;
    const seo = body.seo as Record<string, unknown>;
    delete content.theme;
    delete content.navigation;
    delete content.footer;
    if (!Array.isArray(content.sections) || content.sections.length > 40) return platformFail(res, 400, 'Page content needs a sections list with at most 40 entries');
    if (!content.hero || typeof content.hero !== 'object' || Array.isArray(content.hero)) return platformFail(res, 400, 'Page content needs a hero section');
    const hero = content.hero as Record<string, unknown>;
    if (!textField(hero.heading, 200) || !textField(hero.description, 1000)) return platformFail(res, 400, 'Hero heading or description is too long');
    for (const [key, max] of Object.entries({ eyebrow: 120, imageUrl: 1000, imageAlt: 300, primaryCtaLabel: 100, primaryCtaHref: 1000, secondaryCtaLabel: 100, secondaryCtaHref: 1000 })) {
      if (hero[key] !== undefined && !textField(hero[key], max)) return platformFail(res, 400, `Hero ${key} is too long`);
    }
    if (hero.layout !== undefined && !['centered', 'split'].includes(String(hero.layout))) return platformFail(res, 400, 'Hero layout is invalid');
    if (hero.alignment !== undefined && !['left', 'center'].includes(String(hero.alignment))) return platformFail(res, 400, 'Hero alignment is invalid');
    if (hero.tone !== undefined && !['default', 'soft', 'brand'].includes(String(hero.tone))) return platformFail(res, 400, 'Hero color style is invalid');
    if (hero.size !== undefined && !['compact', 'standard', 'large'].includes(String(hero.size))) return platformFail(res, 400, 'Hero size is invalid');
    if (typeof hero.imageUrl === 'string' && !safeImageUrl(hero.imageUrl)) return platformFail(res, 400, 'Hero image must use HTTPS or a local path');
    for (const key of ['primaryCtaHref', 'secondaryCtaHref']) if (typeof hero[key] === 'string' && !safeInternalUrl(hero[key] as string)) return platformFail(res, 400, 'Hero buttons must link to a local path');
    for (const [index, candidate] of content.sections.entries()) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return platformFail(res, 400, `Section ${index + 1} must be an object`);
      const section = candidate as Record<string, unknown>;
      for (const [key, max] of Object.entries({ id: 80, eyebrow: 100, title: 200, body: 5000, imageUrl: 1000, imageAlt: 300, ctaLabel: 100, ctaHref: 1000 })) {
        if (!textField(section[key], max)) return platformFail(res, 400, `Section ${index + 1}: ${key} is missing or too long`);
      }
      if (section.layout !== undefined && section.layout !== 'standard' && section.layout !== 'split' && section.layout !== 'banner') return platformFail(res, 400, `Section ${index + 1}: layout is unsupported`);
      if (section.kind !== undefined && !['content', 'feature-grid', 'stats', 'faq', 'bullet-list', 'form-copy'].includes(String(section.kind))) return platformFail(res, 400, `Section ${index + 1}: block type is unsupported`);
      if (!safeInternalUrl(section.ctaHref as string)) return platformFail(res, 400, `Section ${index + 1}: button destination must be a local path`);
      if (section.items !== undefined) {
        if (!Array.isArray(section.items) || section.items.length > 60) return platformFail(res, 400, `Section ${index + 1}: block can have up to 60 items`);
        for (const [itemIndex, itemCandidate] of section.items.entries()) {
          if (!itemCandidate || typeof itemCandidate !== 'object' || Array.isArray(itemCandidate)) return platformFail(res, 400, `Section ${index + 1}, item ${itemIndex + 1} must be an object`);
          const item = itemCandidate as Record<string, unknown>;
          if (!textField(item.id, 80) || (item.eyebrow !== undefined && !textField(item.eyebrow, 100)) || !textField(item.title, 200) || !textField(item.body, 3000) || (item.imageUrl !== undefined && !textField(item.imageUrl, 1000)) || (item.imageAlt !== undefined && !textField(item.imageAlt, 300)) || (item.href !== undefined && !textField(item.href, 1000))) return platformFail(res, 400, `Section ${index + 1}, item ${itemIndex + 1} has invalid text or media fields`);
          if (typeof item.href === 'string' && !safeInternalUrl(item.href)) return platformFail(res, 400, `Section ${index + 1}, item ${itemIndex + 1} destination must be a local path`);
          if (typeof item.imageUrl === 'string' && !safeImageUrl(item.imageUrl)) return platformFail(res, 400, `Section ${index + 1}, item ${itemIndex + 1} image must use HTTPS or a local path`);
        }
      }
    }
    if (content.navigation !== undefined) {
      if (!content.navigation || typeof content.navigation !== 'object' || Array.isArray(content.navigation)) return platformFail(res, 400, 'Header navigation must be an object');
      const navigation = content.navigation as Record<string, unknown>;
      if (!textField(navigation.pricingLabel, 80) || !navigation.pricingLabel.trim() || !textField(navigation.pricingHref, 300) || !navigation.pricingHref.startsWith('/') || navigation.pricingHref.startsWith('//') || !textField(navigation.ctaLabel, 100) || !navigation.ctaLabel.trim() || !textField(navigation.ctaHref, 300) || !navigation.ctaHref.startsWith('/') || navigation.ctaHref.startsWith('//') || !textField(navigation.platformExploreLabel, 100) || !navigation.platformExploreLabel.trim() || !textField(navigation.platformExploreHref, 300) || !navigation.platformExploreHref.startsWith('/') || navigation.platformExploreHref.startsWith('//')) return platformFail(res, 400, 'Header links must use local paths and short labels');
      if (!Array.isArray(navigation.menus) || navigation.menus.length > 8) return platformFail(res, 400, 'Header navigation can have up to 8 menus');
      const menuIds = new Set<string>();
      for (const [menuIndex, menuCandidate] of navigation.menus.entries()) {
        if (!menuCandidate || typeof menuCandidate !== 'object' || Array.isArray(menuCandidate)) return platformFail(res, 400, `Menu ${menuIndex + 1} must be an object`);
        const menu = menuCandidate as Record<string, unknown>;
        if (!textField(menu.id, 60) || !/^[A-Za-z0-9-]+$/.test(menu.id) || menuIds.has(menu.id) || !textField(menu.label, 80) || !Array.isArray(menu.groups) || menu.groups.length > 10) return platformFail(res, 400, `Menu ${menuIndex + 1} has an invalid ID, label, or group list`);
        menuIds.add(menu.id);
        for (const [groupIndex, groupCandidate] of menu.groups.entries()) {
          if (!groupCandidate || typeof groupCandidate !== 'object' || Array.isArray(groupCandidate)) return platformFail(res, 400, `Menu ${menuIndex + 1}, group ${groupIndex + 1} must be an object`);
          const group = groupCandidate as Record<string, unknown>;
          if (!textField(group.heading, 100) || !Array.isArray(group.items) || group.items.length > 30) return platformFail(res, 400, `Menu ${menuIndex + 1}, group ${groupIndex + 1} has invalid links`);
          for (const [itemIndex, itemCandidate] of group.items.entries()) {
            if (!itemCandidate || typeof itemCandidate !== 'object' || Array.isArray(itemCandidate)) return platformFail(res, 400, `Menu link ${itemIndex + 1} must be an object`);
            const item = itemCandidate as Record<string, unknown>;
            if (!textField(item.label, 100) || !textField(item.description, 240) || !textField(item.href, 500) || !item.href.startsWith('/') || item.href.startsWith('//') || !textField(item.icon, 60)) return platformFail(res, 400, `Menu link ${itemIndex + 1} has invalid text, icon, or destination`);
          }
        }
      }
    }
    if (content.footer !== undefined) {
      if (!content.footer || typeof content.footer !== 'object' || Array.isArray(content.footer)) return platformFail(res, 400, 'Footer settings must be an object');
      const footer = content.footer as Record<string, unknown>;
      if (!textField(footer.description, 500) || !textField(footer.socialHeading, 80) || !textField(footer.copyrightText, 160) || !Array.isArray(footer.groups) || footer.groups.length > 12 || !Array.isArray(footer.socialLinks) || footer.socialLinks.length > 12 || !Array.isArray(footer.legalLinks) || footer.legalLinks.length > 20) return platformFail(res, 400, 'Footer settings have invalid text, group, or link lists');
      for (const [groupIndex, groupCandidate] of footer.groups.entries()) {
        if (!groupCandidate || typeof groupCandidate !== 'object' || Array.isArray(groupCandidate)) return platformFail(res, 400, `Footer group ${groupIndex + 1} must be an object`);
        const group = groupCandidate as Record<string, unknown>;
        if (!textField(group.heading, 100) || !Array.isArray(group.links) || group.links.length > 30) return platformFail(res, 400, `Footer group ${groupIndex + 1} has invalid links`);
        for (const [linkIndex, linkCandidate] of group.links.entries()) {
          if (!linkCandidate || typeof linkCandidate !== 'object' || Array.isArray(linkCandidate)) return platformFail(res, 400, `Footer link ${linkIndex + 1} must be an object`);
          const link = linkCandidate as Record<string, unknown>;
          if (!textField(link.label, 100) || !textField(link.href, 500) || !link.href.startsWith('/') || link.href.startsWith('//')) return platformFail(res, 400, `Footer link ${linkIndex + 1} must use a local path and short label`);
        }
      }
      for (const linkList of [footer.legalLinks, footer.socialLinks]) {
        for (const [linkIndex, linkCandidate] of linkList.entries()) {
          if (!linkCandidate || typeof linkCandidate !== 'object' || Array.isArray(linkCandidate)) return platformFail(res, 400, `Footer link ${linkIndex + 1} must be an object`);
          const link = linkCandidate as Record<string, unknown>;
          if (!textField(link.label, 100) || !textField(link.href, 500)) return platformFail(res, 400, `Footer link ${linkIndex + 1} has invalid text or URL`);
          const isSocial = linkList === footer.socialLinks;
          if (isSocial) {
            try { if (new URL(link.href).protocol !== 'https:') return platformFail(res, 400, 'Social links must use HTTPS'); }
            catch { return platformFail(res, 400, 'Social links must be valid HTTPS URLs'); }
            if (!textField(link.icon, 60)) return platformFail(res, 400, 'Social link icon is invalid');
          } else if (!link.href.startsWith('/') || link.href.startsWith('//')) return platformFail(res, 400, 'Legal links must use local paths');
        }
      }
    }
    if (content.pricing !== undefined) {
      if (!content.pricing || typeof content.pricing !== 'object' || Array.isArray(content.pricing)) return platformFail(res, 400, 'Pricing catalogue must be an object');
      const pricing = content.pricing as Record<string, unknown>;
      if (!Array.isArray(pricing.plans) || pricing.plans.length < 1 || pricing.plans.length > 10) return platformFail(res, 400, 'Pricing needs between 1 and 10 plans');
      const planIds = new Set<string>();
      for (const [index, candidate] of pricing.plans.entries()) {
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return platformFail(res, 400, `Plan ${index + 1} must be an object`);
        const plan = candidate as Record<string, unknown>;
        if (!textField(plan.id, 80) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plan.id) || planIds.has(plan.id)) return platformFail(res, 400, `Plan ${index + 1} needs a unique lowercase stable ID`);
        planIds.add(plan.id);
        if (!textField(plan.name, 100) || !plan.name.trim() || !textField(plan.tag, 120)) return platformFail(res, 400, `Plan ${index + 1} needs a name and a short label`);
        if (!textField(plan.currency, 3) || !/^[A-Z]{3}$/.test(plan.currency)) return platformFail(res, 400, `Plan ${index + 1} needs a three-letter currency code`);
        if (plan.billingBasis !== 'PER_EMPLOYEE' && plan.billingBasis !== 'FLAT_FEE') return platformFail(res, 400, `Plan ${index + 1} has an unsupported billing basis`);
        for (const key of ['monthlyPrice', 'annualMonthlyPrice']) {
          const price = plan[key];
          if (price !== null && (typeof price !== 'number' || !Number.isFinite(price) || price < 0)) return platformFail(res, 400, `Plan ${index + 1}: ${key} must be a non-negative price or null`);
        }
        if ((plan.monthlyPrice === null) !== (plan.annualMonthlyPrice === null)) return platformFail(res, 400, `Plan ${index + 1} must set both prices or leave both blank`);
        if (plan.maxSeats !== null && (typeof plan.maxSeats !== 'number' || !Number.isSafeInteger(plan.maxSeats) || plan.maxSeats < 1)) return platformFail(res, 400, `Plan ${index + 1} maximum seats must be a positive integer or null`);
        if (!Array.isArray(plan.features) || plan.features.length > 30 || !plan.features.every((feature) => textField(feature, 300))) return platformFail(res, 400, `Plan ${index + 1} features must be a list of up to 30 short text values`);
        if (!textField(plan.cta, 100) || !plan.cta.trim() || !textField(plan.href, 1000) || !plan.href.trim() || !safeInternalUrl(plan.href)) return platformFail(res, 400, `Plan ${index + 1} has an invalid call to action`);
        if (typeof plan.featured !== 'boolean') return platformFail(res, 400, `Plan ${index + 1} featured state must be true or false`);
      }
      if (pricing.comparisonGroups !== undefined) {
        if (!Array.isArray(pricing.comparisonGroups) || pricing.comparisonGroups.length > 20) return platformFail(res, 400, 'Pricing comparison can have up to 20 categories');
        for (const [groupIndex, groupCandidate] of pricing.comparisonGroups.entries()) {
          if (!groupCandidate || typeof groupCandidate !== 'object' || Array.isArray(groupCandidate)) return platformFail(res, 400, `Comparison category ${groupIndex + 1} must be an object`);
          const group = groupCandidate as Record<string, unknown>;
          if (!textField(group.id, 80) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(group.id) || !textField(group.category, 120) || !Array.isArray(group.features) || group.features.length > 120) return platformFail(res, 400, `Comparison category ${groupIndex + 1} has invalid fields`);
          for (const [featureIndex, featureCandidate] of group.features.entries()) {
            if (!featureCandidate || typeof featureCandidate !== 'object' || Array.isArray(featureCandidate)) return platformFail(res, 400, `Comparison feature ${featureIndex + 1} must be an object`);
            const feature = featureCandidate as Record<string, unknown>;
            if (!textField(feature.id, 100) || !textField(feature.name, 160) || !feature.values || typeof feature.values !== 'object' || Array.isArray(feature.values)) return platformFail(res, 400, `Comparison feature ${featureIndex + 1} has invalid fields`);
            for (const [planId, value] of Object.entries(feature.values as Record<string, unknown>)) {
              if (!planIds.has(planId) || (typeof value !== 'boolean' && !textField(value, 120))) return platformFail(res, 400, `Comparison feature ${featureIndex + 1} has an invalid plan value`);
            }
          }
        }
      }
      if (pricing.faqs !== undefined) {
        if (!Array.isArray(pricing.faqs) || pricing.faqs.length > 40) return platformFail(res, 400, 'Pricing FAQ can have up to 40 questions');
        for (const [faqIndex, faqCandidate] of pricing.faqs.entries()) {
          if (!faqCandidate || typeof faqCandidate !== 'object' || Array.isArray(faqCandidate)) return platformFail(res, 400, `Pricing question ${faqIndex + 1} must be an object`);
          const faq = faqCandidate as Record<string, unknown>;
          if (!textField(faq.id, 80) || !textField(faq.question, 300) || !textField(faq.answer, 3000)) return platformFail(res, 400, `Pricing question ${faqIndex + 1} has invalid text`);
        }
      }
    }
    if (!textField(seo.title, 70) || seo.title.trim().length < 1) return platformFail(res, 400, 'SEO title must contain between 1 and 70 characters');
    if (!textField(seo.description, 320)) return platformFail(res, 400, 'SEO description must be at most 320 characters');
    if (!textField(seo.canonicalUrl, 500) || !safeCanonicalUrl(seo.canonicalUrl)) return platformFail(res, 400, 'Canonical URL must be a local path or use the configured public site origin');
    if (typeof seo.noIndex !== 'boolean') return platformFail(res, 400, 'Indexing preference must be true or false');
    if (seo.noFollow !== undefined && typeof seo.noFollow !== 'boolean') return platformFail(res, 400, 'Link-follow preference must be true or false');
    for (const [key, max] of Object.entries({ openGraphTitle: 120, openGraphDescription: 320, openGraphImageUrl: 1000, openGraphImageAlt: 300, twitterTitle: 120, twitterDescription: 320, twitterImageUrl: 1000 })) {
      if (seo[key] !== undefined && !textField(seo[key], max)) return platformFail(res, 400, `${key} is too long or invalid`);
    }
    if (seo.openGraphImageUrl !== undefined && !safeImageUrl(seo.openGraphImageUrl as string)) return platformFail(res, 400, 'Open Graph image must use HTTPS or a local path');
    if (seo.twitterImageUrl !== undefined && !safeImageUrl(seo.twitterImageUrl as string)) return platformFail(res, 400, 'Twitter image must use HTTPS or a local path');
    if (seo.twitterCard !== undefined && seo.twitterCard !== 'summary' && seo.twitterCard !== 'summary_large_image') return platformFail(res, 400, 'Twitter card type is invalid');
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const nextVersion = page.draftVersion + 1;
    const updated = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsPage.updateMany({
        where: { id: page.id, draftVersion: page.draftVersion, status: { not: 'ARCHIVED' } },
        data: {
          title: (body.title as string).trim(), draftContent: content as Prisma.InputJsonValue, draftSeo: seo as Prisma.InputJsonValue,
          draftVersion: nextVersion, updatedByAdminId: adminId,
        },
      });
      if (changed.count !== 1) return null;
      await tx.cmsPageRevision.create({
        data: { pageId: page.id, version: nextVersion, title: (body.title as string).trim(), content: content as Prisma.InputJsonValue, seo: seo as Prisma.InputJsonValue, changeNote: typeof body.changeNote === 'string' ? body.changeNote.slice(0, 200) : null, createdById: adminId },
      });
      return tx.cmsPage.findUnique({ where: { id: page.id } });
    });
    if (!updated) return platformFail(res, 409, 'This page changed while you were saving. Reload before trying again.');
    platformOk(res, updated);
  } catch (error) { next(error); }
}));

admin.post('/pages/:slug/revisions/:version/restore', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = await masterPrisma.cmsPage.findUnique({ where: { slug: req.params['slug'] } });
    if (!page) return platformFail(res, 404, 'CMS page not found');
    if (page.status === 'ARCHIVED') return platformFail(res, 409, 'Restore the archived page before restoring a revision');
    const version = Number(req.params['version']);
    if (!Number.isSafeInteger(version) || version < 1) return platformFail(res, 400, 'Revision number is invalid');
    const body = req.body as Record<string, unknown>;
    if (body.expectedVersion !== page.draftVersion) return platformFail(res, 409, 'This page changed since you opened it. Reload before restoring a revision.');
    const revision = await masterPrisma.cmsPageRevision.findUnique({ where: { pageId_version: { pageId: page.id, version } } });
    if (!revision) return platformFail(res, 404, 'Revision not found');
    const nextVersion = page.draftVersion + 1;
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const restored = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsPage.updateMany({ where: { id: page.id, draftVersion: page.draftVersion, status: { not: 'ARCHIVED' } }, data: { title: revision.title || page.title, draftContent: revision.content as Prisma.InputJsonValue, draftSeo: revision.seo as Prisma.InputJsonValue, draftVersion: nextVersion, updatedByAdminId: adminId } });
      if (changed.count !== 1) return null;
      await tx.cmsPageRevision.create({ data: { pageId: page.id, version: nextVersion, title: revision.title || page.title, content: revision.content as Prisma.InputJsonValue, seo: revision.seo as Prisma.InputJsonValue, changeNote: `Restored from revision ${version}`, createdById: adminId } });
      return tx.cmsPage.findUnique({ where: { id: page.id }, include: { revisions: { orderBy: { version: 'desc' }, take: 30, select: { id: true, version: true, title: true, changeNote: true, createdById: true, createdAt: true } } } });
    });
    if (!restored) return platformFail(res, 409, 'This page changed while restoring the revision. Reload and try again.');
    platformOk(res, restored);
  } catch (error) { next(error); }
}));

admin.post('/pages/:slug/publish', governedHandler(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = await masterPrisma.cmsPage.findUnique({ where: { slug: req.params['slug'] } });
    if (!page) return platformFail(res, 404, 'CMS page not found');
    if (page.status === 'ARCHIVED') return platformFail(res, 409, 'Restore the page before publishing it');
    const draftContent = page.draftContent as { hero?: { heading?: unknown }; sections?: unknown[] };
    if (typeof draftContent.hero?.heading !== 'string' || draftContent.hero.heading.trim().length === 0) {
      return platformFail(res, 400, 'Add a hero heading before publishing this page');
    }
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const published = await masterPrisma.$transaction(async (tx) => {
      const changed = await tx.cmsPage.updateMany({
        where: { id: page.id, draftVersion: page.draftVersion, status: { not: 'ARCHIVED' } },
        data: {
          publishedTitle: page.title, publishedContent: page.draftContent as Prisma.InputJsonValue, publishedSeo: page.draftSeo as Prisma.InputJsonValue,
          publishedVersion: page.draftVersion, status: 'PUBLISHED',
          publishedAt: new Date(), publishedByAdminId: adminId,
        },
      });
      return changed.count === 1 ? tx.cmsPage.findUnique({ where: { id: page.id } }) : null;
    });
    if (!published) return platformFail(res, 409, 'The page changed while you were publishing. Reload and try again.');
    platformOk(res, published);
  } catch (error) { next(error); }
}));

const publicContent = Router();
publicContent.get('/site-chrome', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await getOrCreateCmsSiteChrome();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('ETag', `W/\"site-chrome-${row.publishedVersion}\"`);
    if (req.fresh) return res.status(304).end();
    platformOk(res, { navigation: row.publishedNavigation, footer: row.publishedFooter, version: row.publishedVersion, publishedAt: row.publishedAt });
  } catch (error) { next(error); }
});
publicContent.get('/theme', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await getOrCreateCmsTheme();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('ETag', `W/\"theme-${row.publishedVersion}\"`);
    if (req.fresh) return res.status(304).end();
    platformOk(res, { theme: row.publishedTheme, version: row.publishedVersion, publishedAt: row.publishedAt });
  } catch (error) { next(error); }
});
publicContent.get('/preview/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const grant = await masterPrisma.cmsPreviewGrant.findUnique({ where: { token: req.params['token'] } });
    if (!grant || grant.expiresAt <= new Date()) return platformFail(res, 404, 'Preview link expired');
    const page = await masterPrisma.cmsPage.findUnique({ where: { slug: grant.pageSlug }, select: { route: true, template: true } });
    if (!page || (typeof req.query['route'] === 'string' && req.query['route'] !== page.route) || (typeof req.query['slug'] === 'string' && req.query['slug'] !== grant.pageSlug)) return platformFail(res, 404, 'Preview route does not match');
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    const previewSeo = { ...(grant.seo as Record<string, unknown>), noIndex: true, noFollow: true };
    platformOk(res, { route: page.route, template: page.template, title: grant.title, content: grant.content, seo: previewSeo, version: 0, publishedAt: null });
  } catch (error) { next(error); }
});
publicContent.get('/preview/:token/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const grant = await masterPrisma.cmsPreviewGrant.findUnique({ where: { token: req.params['token'] } });
    if (!grant || grant.expiresAt <= new Date()) return platformFail(res, 404, 'Preview link expired');
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    platformOk(res, { theme: grant.siteTheme, navigation: grant.siteNavigation, footer: grant.siteFooter });
  } catch (error) { next(error); }
});

publicContent.get('/crawler-settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await masterPrisma.cmsCrawlerSettings.findUnique({ where: { id: 'default' } });
    res.setHeader('Cache-Control', 'no-store');
    platformOk(res, row?.settings ?? DEFAULT_CRAWLER_SETTINGS);
  } catch (error) { next(error); }
});

publicContent.get('/blog-posts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const posts = await masterPrisma.cmsBlogPost.findMany({ where: { status: 'PUBLISHED', publishedVersion: { not: null }, publishedSlug: { not: null } }, orderBy: { publishedAt: 'desc' }, select: { publishedSlug: true, published: true, publishedVersion: true, publishedAt: true } });
    res.setHeader('Cache-Control', 'no-store');
    platformOk(res, posts.map((post) => ({ slug: post.publishedSlug!, ...(post.published as Record<string, unknown>), version: post.publishedVersion, publishedAt: post.publishedAt })));
  } catch (error) { next(error); }
});

publicContent.get('/blog-posts/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await masterPrisma.cmsBlogPost.findUnique({ where: { publishedSlug: req.params['slug'] } });
    if (!post || post.status !== 'PUBLISHED' || !post.published || post.publishedVersion === null) return platformFail(res, 404, 'Published post not found');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('ETag', `W/"blog-${post.id}-${post.publishedVersion}"`);
    if (req.fresh) return res.status(304).end();
    platformOk(res, { slug: post.publishedSlug, ...(post.published as Record<string, unknown>), version: post.publishedVersion, publishedAt: post.publishedAt });
  } catch (error) { next(error); }
});

publicContent.get('/media/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const asset = await masterPrisma.cmsMediaAsset.findUnique({ where: { id: req.params['id'] }, select: { id: true, publishedAt: true, storageKey: true, data: true, mimeType: true, filename: true, sizeBytes: true, updatedAt: true } });
    if (!asset) return platformFail(res, 404, 'Image not found');
    if(!asset.publishedAt){
      const token=typeof req.query['preview_token']==='string'?req.query['preview_token']:'';
      const grant=token?await masterPrisma.cmsPreviewGrant.findUnique({where:{token}}):null;
      const references=grant?JSON.stringify([grant.content,grant.siteNavigation,grant.siteFooter]):'';
      if(!grant||grant.expiresAt<=new Date()||![...references.matchAll(/\/api\/public\/(?:content\/)?media\/([a-zA-Z0-9_-]+)/g)].some(match=>match[1]===asset.id))return platformFail(res,404,'Published image not found');
      res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Robots-Tag','noindex');
    }

    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${asset.filename.replace(/["\\\r\n]/g, '')}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if(asset.publishedAt)res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    res.setHeader('Last-Modified', asset.updatedAt.toUTCString());
    if (asset.storageKey) {
      res.setHeader('Content-Length', String(asset.sizeBytes));
      const stream = await cmsMediaStorage.get(asset.storageKey);
      stream.on('error', (error) => { if (res.headersSent) res.destroy(error); else next(error); });
      stream.pipe(res);
    } else if (asset.data) res.status(200).send(Buffer.from(asset.data));
    else platformFail(res, 404, 'Image data not found');
  } catch (error) { next(error); }
});

publicContent.get('/redirect', async (req, res, next) => {
 try { const source = typeof req.query['path'] === 'string' ? req.query['path'] : ''; const row = await masterPrisma.cmsRedirect.findUnique({where:{source}}); res.setHeader('Cache-Control','no-store'); if(!row)return platformFail(res,404,'Redirect not found'); platformOk(res,{destination:row.destination,statusCode:row.statusCode}); }catch(e){next(e)}
});

publicContent.get('/by-route', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const route = typeof req.query['route'] === 'string' ? req.query['route'] : '';
    const page = await masterPrisma.cmsPage.findUnique({ where: { route } });
    if (!page || page.status !== 'PUBLISHED' || !page.publishedContent || !page.publishedSeo || page.publishedVersion === null) return platformFail(res, 404, 'Published page not found');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('ETag', `W/\"cms-${page.id}-${page.publishedVersion}\"`);
    if (req.fresh) return res.status(304).end();
    if (page.publishedAt) res.setHeader('Last-Modified', page.publishedAt.toUTCString());
    platformOk(res, { route: page.route, template: page.template, title: page.publishedTitle ?? page.title, content: page.publishedContent, seo: page.publishedSeo, version: page.publishedVersion, publishedAt: page.publishedAt });
  } catch (error) { next(error); }
});

publicContent.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pages = await masterPrisma.cmsPage.findMany({
      where: { status: 'PUBLISHED', publishedVersion: { not: null } },
      orderBy: { route: 'asc' },
      select: { route: true, publishedSeo: true, publishedAt: true, publishedVersion: true },
    });
    res.setHeader('Cache-Control', 'no-store');
    platformOk(res, pages.map((page) => ({ route: page.route, seo: page.publishedSeo, publishedAt: page.publishedAt, version: page.publishedVersion })));
  } catch (error) { next(error); }
});

publicContent.get('/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = await masterPrisma.cmsPage.findUnique({ where: { slug: req.params['slug'] } });
    if (!page || page.status !== 'PUBLISHED' || !page.publishedContent || !page.publishedSeo || page.publishedVersion === null) {
      return platformFail(res, 404, 'Published page not found');
    }
    const etag = `W/"cms-${page.id}-${page.publishedVersion}"`;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('ETag', etag);
    if (req.fresh) return res.status(304).end();
    if (page.publishedAt) res.setHeader('Last-Modified', page.publishedAt.toUTCString());
    res.setHeader('X-CMS-Revision', String(page.publishedVersion));
    platformOk(res, {
      route: page.route,
      template: page.template,
      title: page.publishedTitle ?? page.title,
      content: page.publishedContent,
      seo: page.publishedSeo,
      version: page.publishedVersion,
      publishedAt: page.publishedAt,
    });
  } catch (error) { next(error); }
});

export { admin as adminCmsRoutes, publicContent as publicCmsRoutes };

// Restoring global settings creates a new draft; the published snapshot stays live.
for (const kind of ['theme', 'site-chrome'] as const) {
 admin.post(`/${kind}/revisions/:version/restore`, governedHandler(async(req,res,next)=>{
  try{
   const body=req.body as {expectedVersion?:number};const version=Number(req.params['version']);
   if(!Number.isSafeInteger(version)||version<1)return platformFail(res,400,'Invalid revision');
   const current=kind==='theme'?await getOrCreateCmsTheme():await getOrCreateCmsSiteChrome();
   if(body.expectedVersion!==current.draftVersion)return platformFail(res,409,'Settings changed; reload before restoring');
   const revision=kind==='theme'?await masterPrisma.cmsSiteThemeRevision.findUnique({where:{themeId_version:{themeId:'global',version}}}):await masterPrisma.cmsSiteChromeRevision.findUnique({where:{chromeId_version:{chromeId:'global',version}}});
   if(!revision)return platformFail(res,404,'Revision not found');
   const nextVersion=current.draftVersion+1;
   if(kind==='theme'){
    const theme=(revision as any).theme;
    await masterPrisma.cmsSiteTheme.update({where:{id:'global'},data:{draftTheme:theme,draftVersion:nextVersion}});
    await masterPrisma.cmsSiteThemeRevision.create({data:{themeId:'global',version:nextVersion,theme,changeNote:`Restored from revision ${version}`}});
   }else{
    const{navigation,footer}=revision as any;
    await masterPrisma.cmsSiteChrome.update({where:{id:'global'},data:{draftNavigation:navigation,draftFooter:footer,draftVersion:nextVersion}});
    await masterPrisma.cmsSiteChromeRevision.create({data:{chromeId:'global',version:nextVersion,navigation,footer,changeNote:`Restored from revision ${version}`}});
   }
   platformOk(res,{draftVersion:nextVersion});
  }catch(e){next(e)}
 }));
}

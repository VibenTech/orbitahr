import { PrismaClient } from './client';
import bcrypt from 'bcryptjs';
import { getWebsiteCmsSeed, WEBSITE_CMS_SEED_PAGES } from '../../apps/admin-web/lib/cms-seed';
import { DEFAULT_SITE_FOOTER, DEFAULT_SITE_NAVIGATION } from '../../apps/admin-web/lib/site-chrome';
import { emailThemeFromSiteColors } from '../shared-types/src/emailTheme';
import { buildEmailTemplateSeeds, EMAIL_TEMPLATE_SEED_OWNER } from './email-template-seed';

const prisma = new PrismaClient();

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

async function seedWebsiteCms() {
  let seeded = 0;
  let skipped = 0;

  for (const descriptor of WEBSITE_CMS_SEED_PAGES) {
    const pageSeed = getWebsiteCmsSeed(descriptor);
    if (!pageSeed) continue;

    const existing = await prisma.cmsPage.findUnique({ where: { slug: descriptor.slug } });
    const currentContent = existing?.draftContent as { hero?: { heading?: unknown } } | undefined;
    const hasExistingCopy = typeof currentContent?.hero?.heading === 'string' && currentContent.hero.heading.trim().length > 0;
    const revisions = existing ? await prisma.cmsPageRevision.findMany({ where: { pageId: existing.id }, orderBy: { version: 'asc' } }) : [];
    const isUntouchedSeed = !!existing
      && existing.publishedVersion === null
      && existing.status !== 'ARCHIVED'
      && revisions.some((revision) => revision.version === 1 && revision.changeNote === 'Static website content seed')
      && stableJson(existing.draftContent) === stableJson(pageSeed.content)
      && stableJson(existing.draftSeo) === stableJson(pageSeed.seo)
      && revisions.every((revision) => stableJson(revision.content) === stableJson(pageSeed.content) && stableJson(revision.seo) === stableJson(pageSeed.seo));
    const latestRevision = revisions.at(-1);
    const isSeedManaged = !!existing
      && existing.status !== 'ARCHIVED'
      && !!latestRevision
      && stableJson(latestRevision.content) === stableJson(existing.draftContent)
      && stableJson(latestRevision.seo) === stableJson(existing.draftSeo)
      && revisions.every((revision) => revision.changeNote === 'Static website content seed')
      && (existing.publishedVersion === null || (
        existing.status === 'PUBLISHED'
        && existing.publishedVersion === existing.draftVersion
        && existing.publishedContent !== null
        && stableJson(existing.publishedContent) === stableJson(existing.draftContent)
        && stableJson(existing.publishedSeo) === stableJson(existing.draftSeo)
      ));
    const seedContentIsCurrent = !!existing
      && stableJson(existing.draftContent) === stableJson(pageSeed.content)
      && stableJson(existing.draftSeo) === stableJson(pageSeed.seo);

    // Publish the original static-content seed so the live site can read it
    // from CMS. Preserve any page that has been edited or published already.
    if (existing && !isUntouchedSeed && (hasExistingCopy || existing.draftVersion !== 1 || existing.publishedVersion !== null || existing.status === 'ARCHIVED')) {
      if (isSeedManaged && !seedContentIsCurrent) {
        // A new release may update pages that are still entirely seed-owned.
      } else {
        skipped += 1;
        continue;
      }
    }
    if (existing && isSeedManaged && seedContentIsCurrent) {
      skipped += 1;
      continue;
    }

    await prisma.$transaction(async (tx) => {
      const page = existing
        ? await tx.cmsPage.update({
            where: { id: existing.id },
            data: {
              title: pageSeed.title, template: descriptor.template, draftContent: pageSeed.content, draftSeo: pageSeed.seo,
              status: 'PUBLISHED', publishedTitle: pageSeed.title, publishedContent: pageSeed.content,
              publishedSeo: pageSeed.seo, draftVersion: existing.draftVersion + 1, publishedVersion: existing.draftVersion + 1, publishedAt: new Date(),
            },
          })
        : await tx.cmsPage.create({
            data: {
              slug: descriptor.slug,
              route: descriptor.route,
              title: pageSeed.title,
              template: descriptor.template,
              draftContent: pageSeed.content,
              draftSeo: pageSeed.seo,
              draftVersion: 1,
              publishedTitle: pageSeed.title,
              publishedContent: pageSeed.content,
              publishedSeo: pageSeed.seo,
              publishedVersion: 1,
              publishedAt: new Date(),
              status: 'PUBLISHED',
            },
          });

      const revisionVersion = existing ? existing.draftVersion + 1 : 1;
      await tx.cmsPageRevision.upsert({
        where: { pageId_version: { pageId: page.id, version: revisionVersion } },
        update: { title: pageSeed.title, content: pageSeed.content, seo: pageSeed.seo, changeNote: 'Static website content seed' },
        create: { pageId: page.id, version: revisionVersion, title: pageSeed.title, content: pageSeed.content, seo: pageSeed.seo, changeNote: 'Static website content seed' },
      });
    });
    seeded += 1;
  }

  const currentTheme = await prisma.cmsSiteTheme.findUnique({ where: { id: 'global' } });
  if (!currentTheme) {
    const home = await prisma.cmsPage.findUnique({ where: { slug: 'home' }, select: { publishedContent: true } });
    const theme = (home?.publishedContent as Record<string, unknown> | null)?.theme ?? {
      colors: { primary: '#098A9E', accent: '#040B32', lightBackground: '#FFFFFF', lightSurface: '#FFFFFF', lightText: '#040B32', lightMuted: '#59617B', lightBorder: '#D7DAE3', darkPrimary: '#21A2B4', darkBackground: '#040B32', darkSurface: '#0B1430', darkText: '#FFFFFF', darkMuted: '#B2B9CC', darkBorder: '#263453' },
      typography: { bodyFont: 'Inter', headingFont: 'DM Serif Display', bodySize: 16, bodyLineHeight: 1.65, headingLineHeight: 1.12, h1Size: 60, h2Size: 32 },
      layout: { contentWidth: 1280, sectionSpacing: 80, cardPadding: 24, cardRadius: 16, buttonRadius: 10, buttonHeight: 44 },
    };
    await prisma.cmsSiteTheme.create({ data: { id: 'global', draftTheme: theme as object, publishedTheme: theme as object, revisions: { create: { version: 1, theme: theme as object, changeNote: 'Initial site-wide theme' } } } });
    console.log('[seed] Initial global theme settings created');
  }

  const currentChrome = await prisma.cmsSiteChrome.findUnique({ where: { id: 'global' } });
  if (!currentChrome) {
    const home = await prisma.cmsPage.findUnique({ where: { slug: 'home' }, select: { publishedContent: true, draftContent: true } });
    const content = (home?.publishedContent ?? home?.draftContent ?? {}) as Record<string, unknown>;
    const navigation = content.navigation ?? DEFAULT_SITE_NAVIGATION;
    const footer = content.footer ?? DEFAULT_SITE_FOOTER;
    await prisma.cmsSiteChrome.create({ data: { id: 'global', draftNavigation: navigation as object, draftFooter: footer as object, publishedNavigation: navigation as object, publishedFooter: footer as object, revisions: { create: { version: 1, navigation: navigation as object, footer: footer as object, changeNote: 'Initial global header and footer' } } } });
    console.log('[seed] Initial global header and footer created');
  }

  console.log(`[seed] Website CMS pages ready: ${seeded} synchronized and published, ${skipped} unchanged or customized pages preserved`);
}

/**
 * Seed the default email templates (all branded with the OrbitaHR logo) as published templates.
 * A template the seed created is refreshed on later runs until someone edits it in Email Templates
 * (an edit bumps its version); edited, archived or admin-created templates are never overwritten.
 */
async function seedEmailTemplates() {
  let created = 0;
  let refreshed = 0;
  let preserved = 0;
  // Match the website's published colour theme (Website → Theme); defaults apply if none is published.
  const siteTheme = await prisma.cmsSiteTheme.findUnique({ where: { id: 'global' }, select: { publishedTheme: true } });
  const siteColors = (siteTheme?.publishedTheme as { colors?: Record<string, unknown> } | null)?.colors;
  for (const seed of buildEmailTemplateSeeds(emailThemeFromSiteColors(siteColors))) {
    const existing = await prisma.emailTemplate.findUnique({ where: { key: seed.key } });
    const content = {
      name: seed.name, category: seed.category, description: seed.description, subject: seed.subject,
      previewText: seed.previewText, htmlBody: seed.htmlBody, textBody: seed.textBody, blocks: [], variables: seed.variables as object[],
    };
    if (!existing) {
      await prisma.emailTemplate.create({ data: { key: seed.key, ...content, status: 'PUBLISHED', version: 1, publishedAt: new Date(), createdById: EMAIL_TEMPLATE_SEED_OWNER } });
      created += 1;
      continue;
    }
    const seedOwned = existing.createdById === EMAIL_TEMPLATE_SEED_OWNER && existing.version === 1 && existing.status === 'PUBLISHED';
    const changed = existing.name !== content.name || existing.category !== content.category || existing.description !== content.description
      || existing.subject !== content.subject || existing.previewText !== content.previewText || existing.htmlBody !== content.htmlBody
      || existing.textBody !== content.textBody || stableJson(existing.variables) !== stableJson(content.variables);
    if (seedOwned && changed) {
      await prisma.emailTemplate.update({ where: { id: existing.id }, data: content });
      refreshed += 1;
    } else if (!seedOwned) {
      preserved += 1;
    }
  }
  console.log(`[seed] Email templates ready: ${created} created, ${refreshed} refreshed, ${preserved} customized templates preserved`);
}

async function main() {
  if (process.env['CMS_SEED_ONLY'] !== '1') {
    const email = process.env['PLATFORM_ADMIN_EMAIL'];
    const password = process.env['PLATFORM_ADMIN_PASSWORD'];
    const name = process.env['PLATFORM_ADMIN_NAME'] ?? 'Platform Admin';

    if (!email || !password) {
      console.error('ERROR: PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD must be set');
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await prisma.platformAdmin.upsert({
      where: { email },
      update: { passwordHash, name, isActive: true },
      create: { email, passwordHash, name, isActive: true, cmsRole: 'OWNER' },
    });

    console.log(`[seed] Platform admin ready: ${admin.email} (id=${admin.id})`);
  }

  await seedWebsiteCms();
  await seedEmailTemplates();
}

main()
  .catch((e) => {
    console.error('[seed] Failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

# Website CMS enhancement audit

Checked: 2026-11-03. This is an inventory and gap assessment, not implementation
or browser-test certification. Existing public UI remains code-owned and follows
main `0c55b34`. No application code, database content, device settings or Xcode
files were changed by this audit.

## 1. Broader browser and visual testing — incomplete

Existing evidence: representative Chrome desktop/tablet/mobile review, 50
layout/content regression tests and 18 workflow integration tests. Rendered
structure/style hashes are not pixel comparisons.

Environment checks:

- Safari and safaridriver are installed. Driver reports Safari 26.6.2. This does
  not prove remote automation is enabled or that the CMS passes Safari tests.
- Firefox was not found in the system/user Applications locations checked.
- No CMS Playwright/Cypress/Selenium test configuration or route-wide screenshot
  comparison suite was found. The Playwright browser-cache directory is empty.
- CoreDevice inventory succeeded outside the sandbox. One paired network iPhone
  is recorded as booted with its tunnel disconnected. Five same-machine device
  records are shut down; they are not proof of available physical devices.
  No real-device website tests were performed.
- browserslist targets in admin-web/package.json specify compatibility targets,
  not an executed browser-test matrix.

Remaining work: configure reproducible Chromium/Firefox/WebKit coverage; verify
actual Safari separately; obtain a reachable physical iPhone/Android device;
create approved-main screenshots for every active route at desktop/tablet/mobile
widths and compare CMS rendering under matching content. Cover published blog and
custom routes as well as the current 62 fixed routes. Freeze animation timing and
fonts, and distinguish intentional content changes from design regressions.
WebKit automation and mobile emulation must not be reported as real Safari/iPhone
or physical Android certification.

Sources: apps/admin-web/tests/, services/platform-api/tests/, admin-web package
configuration, installed application inventory and read-only CoreDevice inventory.

## 2. Media improvements — basic workflow exists; advanced tools missing

Implemented:

- PostgreSQL image bytes, stable public URLs and an 8 MB upload limit.
- Image-signature/type validation, file/alt-text search and alt-text editing.
- Private uploads, authenticated previews and publication activation.
- Deletion protection for references in drafts, publications and revisions.

Implemented after this audit:

- New CMS uploads use private MinIO objects when MinIO is configured; the
  existing CMS API URLs and public/preview authorization remain unchanged.
- A schema migration adds an object key and makes the legacy database bytes
  nullable. Existing database-backed assets continue to read until migrated.
- `bun run cms:migrate-media-minio` previews the number of legacy assets;
  adding `-- --apply` moves them to MinIO and removes their database byte copy.
  Keep a database backup and verify MinIO access before applying it.

Still not implemented:

- Media folders, folder navigation or folder API/model.
- Author-controlled crop/resize/focal point, stored derivatives or transform jobs.
- A usage-report endpoint/screen showing referencing records and revisions.
- Width/height population during CMS upload (nullable schema fields already exist).

MinIO infrastructure and a tenant-api storage service exist. CMS media now uses
the same S3-compatible bucket configuration with a separate private `cms/` key
namespace and no public bucket-policy changes. Next.js image
optimization for site images is not a CMS transformation-management workflow.

Recommended implementation: keep existing CMS URLs; add object keys and storage
state; copy/checksum-verify existing bytes with dual reads before removing any
old bytes; retain publication privacy and reference protection. Add folder and
reference-report models/API, then transforms with explicit presets.

Sources: packages/prisma-master/schema.prisma (CmsMediaAsset), platform-api CMS
media routes, admin media page/picker, docker-compose.infra.yml and tenant-api
src/services/storageService.ts.

## 3. Editor improvements — basic editing exists; advanced tools missing

Implemented:

- Blog Markdown textarea with bold, heading and bullet-list insertion controls.
- Free-text category and comma-separated tags, with server-side validation.
- Custom page creation, predefined block types, section editing and reordering.
- Private previews, revisions and publication controls.

Not implemented:

- Visual rich-text editing and a versioned rich-document format/migration.
- Managed categories/tags with stable IDs, rename/merge and assignment screens.
- A reusable block/template library with shared references and versioning.

A block that can be inserted repeatedly is not a shared reusable content record.
Implement these tools for blog/custom-page content. Existing fixed website
composition, section order, typography, animations and styles must remain in code.
Rich text needs a constrained renderer preserving those styles; reusable-block
changes need defined draft, review, publish and rollback propagation.

Sources: website-cms/blog/page.tsx, website-cms/page.tsx, cms-blog-article.tsx,
cms-public-page.tsx and the master Prisma schema.

## 4. SEO tools — core outputs exist; management extensions missing

Implemented:

- Page/article SEO titles/descriptions, indexing controls and supported social
  metadata fields, with draft/published separation.
- Generated sitemap.xml, robots.txt and llms.txt; crawler editing/previews.
- Existing static favicon/logo assets, global metadata and social-image defaults.
- Published page/post sitemap integration and noindex filtering for known CMS rows.

Not implemented:

- Draft/review/publish management for global head tags and approved scripts.
- CMS sitemap inspection/diagnostics UI.
- A sitemap generated exclusively from published CMS inventory.
- CMS management of RSS, manifest/icons, site verification and default social
  images; no RSS/feed or web-manifest generation route was found in admin-web.

Concrete findings:

- sitemap.ts merges hardcoded marketing/product routes with CMS records. Its
  `if (!cms) return [entry]` fallback can retain a URL with no published CMS row;
  some fallback last-modified dates also remain code-defined.
- layout.tsx hardcodes Google Analytics and Facebook integration scripts.
  site-config.ts has placeholder Facebook and Google verification values.
- next.config.mjs script-src allows self/inline scripts but not Google Tag Manager
  or Facebook's external script hosts. Existing Chrome evidence showed these
  external scripts blocked. CMS script settings must be paired with deliberate
  CSP support and verified execution; adding an editor alone would not fix this.

Recommended implementation: versioned global head settings with Owner-controlled
approved integrations, CSP-compatible placements and page-metadata precedence;
CMS-only sitemap membership plus inspection; then RSS/manifest/default-image
management. Reuse existing governance/outbox behavior for publication.

## Implementation order

1. Establish browser/visual baselines before making enhancements.
2. Add media reference reports and object-storage migration foundations.
3. Add managed taxonomy, constrained rich text and custom-page reusable content.
4. Add global head/sitemap management and additional discovery outputs.

Each phase should preserve current public design and prove draft isolation,
permissions, revision restore and publication delivery. Production deployment,
external account configuration and real-device pairing remain separate actions.

# OrbitaHR website CMS: implementation status and review plan

Status recorded: 2026-11-02
Purpose: show what is implemented, what is partial, and what remains for review.

This document describes the current repository state. Items in the roadmap are
planned work, not features that are already available in the admin.
The Phase 0 repository route/content inventory is in
`docs/WEBSITE_CMS_ROUTE_INVENTORY.md`. Its source-level route renderer, editable
fields, content source, preview, and publish mapping is documented, as is the
screen-level interactive CMS editor review. Phase 0 is still in progress because
editor save/publish verification and team capacity/owner confirmation remain
incomplete. No repository source establishes named owners or available hours.
Dates are unassigned. The local migration/seed preserved all 63 website CMS database records; the
editor now shows 62 active records after Careers was removed. Fixed/product
routes passed the original HTTP availability sweep. Interactive Chrome review covered
Pages, Design & theme, Header & Footer, Blog, Media, and Search & crawlers. It
verified the page editor and actual-page preview, shared header/footer preview,
theme controls, article draft preview, media controls, and crawler previews. The
Pages review covered page content, hero/design, sections and FAQs, SEO/social,
revision history, CMS pricing, and page switching. It also found and
fixed a false unsaved-changes warning when switching clean pages. No draft
changes were saved or published. Pricing, Payroll, and About rendered in the initial public review. That review
also found loading/empty states on Contact, Careers, and Demo; Contact and Demo
were subsequently changed to server-load their CMS copy and forms. Per user
direction, the Careers page, job detail/application routes, public jobs proxy,
and CMS navigation exposure were removed from admin-web. Its legacy database
row is hidden and retained. See the route inventory for details.
Phase 0 remains open until editor save/publish paths are verified and team
capacity/owners are confirmed.

## Content persistence completed — 2026-11-03

The user-authorized import saved and published all 4,697 missing original-layout
field instances across 61 pages, using a checksum-verified local CMS backup,
one serializable transaction, version conflict checks, and 61 new revisions.
Existing content/SEO/pricing and all prior revisions were preserved. Home and
Careers were unchanged. The final audit reports 62 active pages, zero missing
draft/published fields, and zero unpublished pages. Re-running the import is a
no-op.

Public original-copy/product-copy readers no longer use bootstrap text defaults.
Before/after rendering of all 62 published routes produced identical HTML hashes
with only React IDs normalized, preserving content and code-owned layout.
Earlier missing-field/default-dependency statements below are historical and
superseded. See `docs/WEBSITE_CMS_DB_VERIFICATION.md` for backup and verification
details. Browser interaction, form submissions, and authenticated editor
Save → Preview → Publish review remain separate outstanding checks.


## Database verification — 2026-11-03

The database is reachable following Docker recovery. Read-only verification
passed for 62 active published pages, 139 revisions, global published settings,
and 11 completed migration records. Import-readiness checks passed for all 124
draft/published snapshots without changing existing content.

The audit confirmed 61 pages lack newly added original-layout fields in both
drafts and publications (4,697 missing field instances per snapshot set). These
fields currently use compatibility defaults. Saving/importing and publishing
them remains required before claiming all restored content is stored in CMS.
No records were changed. Authenticated Save → Preview → Publish and visual
browser checks remain open. See `docs/WEBSITE_CMS_DB_VERIFICATION.md` for evidence
and reproduction. This supersedes the earlier database-unreachable status.


## Content/design ownership audit — 2026-11-02

For existing website routes, code owns composition, spacing, typography, colors,
responsive behavior, animations, and interactions. CMS fields own editable copy,
link destinations, media content, page metadata, and marketing pricing values.
Home now renders its approved section order from a code constant and ignores
inserted CMS blocks and hero design variants. Integration design variants use
stable code-owned IDs rather than editable display names/status copy. Existing
page editors no longer offer section reordering, block insertion/removal, or
hero/block design controls for those fixed routes.

A follow-up source audit connected 109 additional text/destination occurrences,
including informational-page sections and CTA links. URLs read from copy fields
are restricted to supported destinations. A source guard prevents literal
visitor copy/destinations from being added to the restored page templates.
Registered copy fields are checked for editor exposure, CMS overrides, and
unchanged rendered structure. Pricing reads its comparison/FAQ/plan data from
the CMS snapshot instead of unused code-owned fallback arrays.

Imported copy is now compared with the actual persisted draft when determining
whether Save is needed. Newly introduced fields are explicitly unsaved until
stored; Publish uses the existing save-before-publish path. Home interface copy
is split into blocks of at most 60 items, matching the API save limit without
changing public rendering. This corrects the earlier assertion that prefilled
fields necessarily meant the CMS records already contained them.

Verification: 47 tests / 598 assertions pass, plus admin-web TypeScript and
`git diff --check`. The tests cover registered content overrides, stable design,
original visual structure/styles, literal-copy guards, destination validation,
and imported-versus-persisted draft state. These are code/rendering checks,
not a completed browser or live-database workflow review.

Remaining persistence gate: the configured local master database was unreachable
in this session. No database data was changed. Initial-copy compatibility
fallbacks remain available until editors save/publish imported fields; their
presence is not proof of persisted CMS coverage. Run `bun run cms:audit-content`
against the running database to report missing draft/published fields without
writing or applying fallback defaults. Finish actual Save → Preview → Publish
and browser verification before claiming all live content is database-backed.


## Original website UI restored — 2026-11-02

The user selected the website before CMS work as the visual reference: commit
`afb1cd2`. Existing public routes must preserve that version's layout, classes,
inline styles, responsive CSS, typography, colors, animations, and interactions.
CMS work may change text/content; design changes need explicit user direction.

The original About, Platform, Solutions, product detail/console illustrations,
Pricing comparison/FAQ/calculator, Contact, Demo, informational, and legal page
markup now lives in `apps/admin-web/components/original-pages/`. Home, navbar,
footer, hero CSS, theme behavior, and the shared public CSS are restored to the
same baseline. Careers remains removed as previously requested. Blog entries
use the original informational-page sections instead of an appended card grid.

Content still reads the matching published or private-preview CMS snapshot.
Existing matching CMS fields remain bound; additional original copy is editable
in “Original website content” blocks with stable keys. Defaults are merged into
editor state without a database migration, save, or publication. Additional copy
blocks respect the API's 60-item limit, and existing customized values survive.
Original route design is fixed: CMS theme/hero-layout controls no longer restyle
these routes. Their earlier design-control acceptance claims are superseded.
Custom pages retain the generic block renderer. Contact keeps its real submit
API behind the original form; Demo keeps its existing API handler.

Verification: 24 rendering/content/style checks pass, including pre-CMS element,
class, inline-style, Home/header/footer comparisons, draft copy isolation,
section-reorder mappings, and added-copy limits. Admin-web TypeScript validation
passes. A local read-only fixture preview returned HTTP 200 for Home, About,
Platform, Attendance, Pricing, Contact, Demo, Privacy, and Integrations. This
establishes local rendering, not production publication or live form delivery.
The browser-control host was unavailable; interactive and screenshot comparison
remain pending. No database content was saved, seeded, or published.


## Phase 1 progress — in progress (2026-11-02)

Page content, pricing, common SEO/social metadata, shared header/footer settings,
and the public page draft-preview grant are implemented. Contact and Demo
server-render their CMS copy and retain their existing submission APIs. Pricing
plans, comparison data, FAQs, calculator labels, and units come from the CMS
page snapshot. About and Use Cases metadata and structured data, plus Pricing
Product/Offer structured data, use the same page snapshot as the renderer.
Blog article admin previews use draft article content, Blog page display labels,
and the shared public header/footer and theme.

The purpose-built Home renderer preserves the approved visual layout while
reading its hero, sections, FAQ, CTA, integrations, testimonials, and interface
copy from its CMS page. This review connected hero layout/alignment/tone/size
and optional media to that renderer. The Home editor now exposes workflow tab
content and hides generic section layout/type/media/CTA controls for fixed
purpose-built Home sections when those values have no renderer mapping. Home
feature-card media/alt text/links, audience images, integration destinations,
and testimonial destinations are passed to their public components. Generic
feature-grid fallback rendering now includes item media, alt text, eyebrow,
body, and destination. Form-copy items expose the stable key and edit the
rendered text; irrelevant image, CTA, type, and layout inputs are hidden for
block types or fixed Home sections that do not render them. Pricing schema unit
text now uses the CMS billing-unit labels.

Verification on 2026-11-02: Next route types were regenerated after removed
Careers routes; admin-web TypeScript validation and `git diff --check` pass. The
running local Home route returned HTTP 200 and server-rendered the expected
CMS hero heading with centered/soft/large design data attributes. The browser
control host was unavailable for a fresh interactive review in this
continuation, so these renderer changes have not been visually reviewed in the
CMS preview. Earlier authenticated preview checks confirmed draft-only content,
noindex/private/no-store behavior, unchanged draft version, no published API
leak, and saved Home navigation/footer snapshots. No page was saved or
published during this review.

Phase 1 remains open. The field-to-component audit and representative previews
must cover every in-scope route family, remaining dedicated form/product
components, save/publish behavior, and form runtime behavior. Blog article
preview interaction also needs review. Careers and job-detail/application UI
and the admin-web public-jobs proxy were removed per user direction; the legacy
CMS database row is hidden and retained. There are 63 database records and 62
active records shown in the CMS. Team owners/capacity remain unconfirmed and
dates are unassigned.

The shared Header & footer editor and public components now support CMS-managed
screen-reader labels for desktop/mobile navigation, the home link, footer
navigation groups, social navigation, legal navigation, and external social
link announcements. Existing stored settings are merged with compatibility
defaults when loaded, and public navigation no longer renders default visible
menu content when the CMS settings request is unavailable. Save/publish and
interactive accessibility review remain part of the outstanding Phase 1 checks.

Latest local review (2026-11-02): the published theme endpoint returned the
approved teal/navy palette and Inter typography. The CMS theme CSS had mapped
navy directly to the primary action color and applied serif headings globally;
the action mapping now follows the existing teal/navy tokens, its font stacks
avoid a self-referential CSS variable, and CMS heading styles are scoped to
CMS-built pages and blog articles. The public Home HTML contains the restored
hero and corrected tokens. TypeScript validation and `git diff --check` pass.
The authenticated draft preview was repeated: HTTP 200, draft marker rendered,
noindex/private/no-store headers present, draft version unchanged, and no marker
in the published API. Eight in-scope representative public routes returned
HTTP 200, including product detail and form pages. Careers routes were checked
incidentally and are excluded from Phase 1 acceptance.
Interactive Chrome review on 2026-11-02 opened the CMS Pages workspace and
confirmed all 63 grouped page records loaded. Home's actual page preview
rendered its public navbar, sections, and footer in both desktop and mobile
preview modes after the brief initial loading state. The Blog article modal,
in-scope form validation/submission, and save/publish interaction remain
unverified. Per the user's current scope, Careers listings, job details, and
application workflows are outside the requested scope. On 2026-11-02 the
Careers landing page and job-detail/application routes, public-jobs proxy,
seeded admin copy, CMS editor listing, sitemap entry, and `llms.txt` listing
were removed from admin-web. The legacy CMS database row remains hidden and was
not deleted. The tenant recruitment workflow remains separate from admin-web.

A source-level JSX scan of public route files and renderer components found no
literal visible page-copy nodes in active renderers. The remaining literals
identified were in the not-found metadata fallback and unreferenced legacy
`PublicInfoPage` and `HeroShowcase` components. This does not substitute for a
visual pass over every route or an audit of all form interactions and controls.

The Home route uses its original designed page structure rather than the generic
section renderer. Hero, audience, workflow, integrations, testimonials, FAQ,
and CTA content and supporting labels resolve from the Home CMS record, and
their rendered order follows the stored CMS section order. The seed order now
matches the original layout, with the audience cards before the workflow
showcase. Chrome review confirmed the original sans-serif Home headings and
uppercase hero eyebrow. The latest safe seed synchronized two
seed-owned pages and preserved 61 unchanged or customized pages. An authenticated
temporary Home preview rendered a draft-only marker through the public Home
layout (HTTP 200, noindex); the preview API returned private/no-store and noindex
headers, the draft version did not change, and the published content API
remained isolated. The Home visual layout has been checked in Chrome; the
semantic field-to-component audit and interactive preview controls/save/publish
review remain open. The direct-text source scan found no literal page-copy
nodes in active public renderers.

Validation: the admin-web TypeScript check passed after the latest code edits.
The latest direct admin-web and tenant-api TypeScript checks pass. The
platform-api TypeScript check continues to report Prisma JSON input typing
errors in existing blog, crawler, and CMS handlers; the new Header & footer
validation fields add no reported errors. `git diff --check` passes.
The admin-web production build could not fetch its configured Google fonts in
this network-restricted environment. The platform-api TypeScript check reports
JSON typing errors elsewhere in `routes/cms.ts`; no new preview-route error was
reported. The preview-settings master migration and latest CMS seed ran
successfully against the local database. An earlier browser-control outage
prevented review at that time. Chrome later became available and confirmed the
restored Home layout and typography. The authenticated HTTP preview checks above
succeeded; responsive preview controls, the Blog article modal, and editor
save/publish behavior still need interactive review.

## Implemented

### Admin workspace

- Website CMS is part of `apps/admin-web` and has top-level areas for Pages,
  Design & theme, Header & footer, Blog, Media, and Search & crawlers.
- The Pages list groups routes under Home, Platform, Solutions & Services,
  Pricing, Resources, Company, Trust & Legal, and Custom pages.
- Page records can be searched, edited, saved as drafts, published, previewed,
  and restored from a prior revision. New custom routes can be created on
  non-reserved paths.
- Page editing includes a dedicated Hero & design panel for hero text, layout,
  alignment, color treatment, size, image, and buttons. Page layout supports
  content, feature-grid, stats, FAQ, and bullet-list sections, with standard,
  split, and banner layouts. Sections can be added, reordered, edited, and
  removed.
- Page SEO controls include title, description, canonical URL, index/follow
  flags, Open Graph fields, and Twitter card fields.
- The page preview uses a short-lived private grant and loads the actual public
  route with the draft page content.

### Website content and seed

- The seed inventory contains 62 active routes: 16 fixed marketing/legal routes
  and 46 product detail routes. A legacy Careers CMS database row remains hidden.
  Seed synchronization preserves pages that have been customized.
- The CMS seed was run with `CMS_SEED_ONLY=1`; the most recent run synchronized
  one seed-managed page and preserved 62 unchanged or customized pages. The
  latest run synchronized the Blog page to add reusable article display labels;
  an earlier run synchronized the Pricing page calculator copy.
- Home, About, product directory and product detail routes, Solutions, Pricing,
  Integrations, Blog landing, Changelog, Press, Security, Privacy, Terms,
  Cookies, GDPR, and custom catch-all routes render published CMS page data.
- Pricing plans, comparison groups, pricing FAQs, and calculator labels are
  stored with the CMS page content and power the public pricing page and
  calculator. This is the
  source of truth for **website pricing**; it is not a shared commercial plan
  catalogue for tenant subscriptions or existing customer contracts.
- Contact and Demo load their page content from CMS on the server. Their form
  labels, choices, and displayed states have CMS fields; submissions remain
  connected to existing APIs. Careers and job-detail/application UI were
  removed from admin-web per user direction. The source-level direct-text scan
  found no hardcoded visible copy in active public renderers; field-level
  completeness and interactions still need review for in-scope routes.

### Global site settings

- **Design & theme** is global, separate from Home, and stored with independent
  draft and published snapshots plus revision history. It exposes brand and
  light/dark colors, selected fonts, typography sizes/line heights, content
  width, section spacing, card sizing, and button sizing.
- **Header & footer** is global, separate from Home, and stored with independent
  draft and published snapshots plus revision history. It manages navigation
  menus/groups/links, header actions, footer columns, social links, and legal
  links.
- Header & footer has a preview that renders the current draft through the
  public navbar and footer components. Public routes load the published global
  settings.
- Theme tokens are applied through shared CSS variables and mapped component
  styles. This does not yet expose every component-specific design choice in
  the website.

### Blog, media, and SEO files

- Blog posts support draft, publish, archive, revision history, restore, and a
  public article route. Post fields include title, slug, excerpt, body, author,
  category, tags, cover media, and SEO fields.
- Blog body editing is a Markdown textarea with a small formatting toolbar. It
  is not a WordPress-style visual rich-text editor. Categories and tags are
  fields on posts rather than separately managed taxonomies.
- Media supports image upload, search, alt text, usage-aware deletion, and
  public delivery. Image bytes are stored in the master database with an 8 MB
  upload limit; object storage is not connected.
- Search & crawlers manages structured `robots.txt` rules and `llms.txt`
  content, with previews. These are the current editable crawler outputs.
- `/sitemap.xml` is generated automatically. It merges the existing route and
  product inventory with published CMS canonical URLs, noindex state,
  publication dates, custom CMS routes, and published blog posts. The sitemap
  itself does not yet have a CMS control screen and still has a code-defined
  fallback inventory.

### Data delivery and database

- CMS page, blog, media, crawler settings, theme, and site chrome data are in
  the master PostgreSQL database. Draft writes use version checks; public
  endpoints return published snapshots only.
- Public CMS fetches use short revalidation/cache windows. Page and article
  previews are uncached and marked noindex.
- Master database migrations for pages, editorial/media/crawler data, global
  theme, and global site chrome have been applied locally. CMS seed data has
  been run locally.

## Partially implemented or not implemented

- **Page builder:** this is a structured editor, not a free-form WordPress
  builder. There is no drag-and-drop, duplicate/hide/nest workflow, reusable
  block library, page template picker, or editor-created section type. Existing
  sections can be added, reordered with controls, edited, and removed.
- **Page field coverage:** the field-to-component audit remains in progress.
  Home hero design, Home workflow tabs, feature-card media/alt/links, stable
  form-copy keys/text, and pricing schema units now map to their renderers. Contact/Demo forms, product actions,
  and other route-specific controls still need field-by-field verification.
- **Actual-page preview:** page preview grants capture saved draft theme,
  navbar, and footer settings and offer desktop, tablet, and mobile viewport
  controls. Chrome previously confirmed Home's actual preview at desktop and
  mobile widths. Current field-mapping changes still need a fresh interactive
  preview review. Theme settings have a token/sample preview, not a full-site
  interactive theme preview.
- **Publishing foundation:** there is no scheduled publishing, review/approval
  workflow, redirect manager, durable cache-invalidation outbox, or CMS activity
  log. Publishing relies on the current API/cache revalidation windows.
- **Roles and permissions:** CMS uses existing platform authentication. There
  are no CMS-specific Owner/Editor/Publisher roles or granular permissions.
- **SEO file coverage:** there is no CMS interface for sitemap rules, sitemap
  index/splitting, `llms-full.txt`, RSS configuration, verification files,
  manifest/icons, or endpoint health checks. Sitemap and robots generation
  retain code-side behavior/fallbacks. The approved scope is the sitemap,
  `robots.txt`, and `llms.txt`; other outputs are deferred.
- **Media infrastructure:** uploads are database-backed, not object storage;
  folders, image transformations, and broader asset reference reporting are
  not implemented.
- **Theme coverage:** tokens are global and live, but not all existing public
  components consume every editable token, and there is no per-component style
  editor.
- **Pricing scope:** public website pricing is CMS-managed. Commercial plan
  entitlements, subscription terms, sales approvals, audit records, and tenant
  billing prices are not managed by this CMS.

## Proposed next work for review

This order follows the implementation already in the repository. Adjust it
after review before treating it as a committed delivery sequence.

1. **Complete current-page coverage:** document each route's renderer and
   editable fields; move remaining static page sections, form copy, labels, and
   calls to action into CMS data; make each page's actual preview reflect its
   content and shared-site settings.
2. **Improve page building:** add richer approved block types, direct block
   insertion/reordering/duplication/visibility controls, reusable blocks and
   templates, and a visual rich-text editor for long-form content and blog posts.
3. **Finish publishing controls:** add redirects and route history, cache
   invalidation/retry status, scheduling, activity history, and CMS-specific
   roles/approval permissions.
4. **Expand SEO settings:** make sitemap inclusion and generated-file behavior
   reviewable in the panel and add validation/health status for the approved
   sitemap, `robots.txt`, and `llms.txt` outputs.
5. **Move media storage:** add object storage for website assets while
   preserving current URLs, alt text, and usage protection.
6. **Audit the design system:** verify which existing components consume each
   color, typography, spacing, and sizing token; connect remaining shared
   components and add a representative full-page light/dark preview.
7. **Keep the agreed pricing boundary:** manage public website pricing in the
   CMS; leave tenant subscription plans and billing prices out of scope.

## Review checklist

- Confirm whether the implemented CMS scope above matches what you see in the
  admin and public website.
- Mark anything listed as implemented that should be corrected or removed.
- Choose which proposed next-work items matter first, and add any missing
  requirements before implementation continues.

## Key implementation locations

- Admin CMS: `apps/admin-web/app/(admin)/website-cms/`
- Public CMS rendering and data fetches: `apps/admin-web/components/cms-public-page.tsx`,
  `apps/admin-web/lib/cms-public.ts`
- CMS content seed: `apps/admin-web/lib/cms-seed.ts`
- Global site chrome defaults: `apps/admin-web/lib/site-chrome.ts`
- Global theme tokens: `apps/admin-web/lib/cms-theme.ts`
- Platform CMS API: `services/platform-api/src/routes/cms.ts`
- Master database schema and seed: `packages/prisma-master/schema.prisma`,
  `packages/prisma-master/seed.ts`

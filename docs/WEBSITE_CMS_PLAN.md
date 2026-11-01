# OrbitaHR website CMS: implementation status and review plan

Status recorded: 2026-11-02
Purpose: show what is implemented, what is partial, and what remains for review.

This document describes the current repository state. Items in the roadmap are
planned work, not features that are already available in the admin.
The Phase 0 repository route/content inventory is in
`docs/WEBSITE_CMS_ROUTE_INVENTORY.md`. Its route-by-route renderer, editable
fields, content source, preview, and publish mapping is complete, as is the
screen-level interactive CMS editor review. Phase 0 is still in progress because
editor save/publish verification and team capacity/owner confirmation remain
incomplete. No repository source establishes named owners or available hours.
Dates are unassigned. The local
migration/seed preserved all 63 website CMS page records, and all fixed/product
routes passed the HTTP availability sweep. Interactive Chrome review covered
Pages, Design & theme, Header & Footer, Blog, Media, and Search & crawlers. It
verified the page editor and actual-page preview, shared header/footer preview,
theme controls, article draft preview, media controls, and crawler previews. The
Pages review covered page content, hero/design, sections and FAQs, SEO/social,
revision history, CMS pricing, and page switching. It also found and
fixed a false unsaved-changes warning when switching clean pages. No draft
changes were saved or published. Pricing, Payroll, and About rendered in the
initial public review. That review also found loading/empty states on Contact,
Careers, and Demo; follow-up review after Phase 1 server-loading changes
confirmed those pages now show their CMS copy and forms. Per the user's current
scope, Careers page, listings, job detail, and application workflows are
deferred and excluded from Phase 1 acceptance; their local jobs-proxy issue is
not a blocker. See the route inventory for details.
Phase 0 remains open until editor save/publish paths are verified and team
capacity/owners are confirmed.

## Phase 1 progress — in progress (2026-11-02)

Phase 1 work has started. Contact, Demo, and Careers now load their CMS page on
the server, so their public copy is visible before client-side workflows load.
Their form labels, options, and user-facing states are seeded as CMS sections;
Contact and Demo submissions still use their existing public APIs, and Careers
job/application records remain in the job workflow. Page preview grants now
snapshot saved draft theme, navigation, and footer settings, and the page editor
offers desktop, tablet, and mobile viewport controls. Contact, Demo, and Careers
were visually rechecked. The Careers jobs integration now connects through a
dedicated server proxy to the tenant API; the tenant API mounts its public jobs
router using the current job/application schema, and the client maps listing
payload and multipart form fields to that API. Admin-web and tenant-api TypeScript
checks pass. Runtime verification remains pending because tenant-api was not
listening on port 4002. Job applications require the one-time tenant job-board
secret in the server-only `ORBITAHR_PUBLIC_JOBS_APPLY_SECRET` environment
variable. An authenticated HTTP preview check successfully
rendered an unsaved draft marker on Home, Pricing, Contact, Demo, Careers,
About, and `/products/attendance`; each route returned 200 with noindex
metadata. Home also rendered its saved navbar/footer snapshot, the published
API excluded the marker, and the page draft version stayed unchanged. Interactive
viewport controls, save, publish, and form submission checks have not been
completed. Pricing display
labels and units, the contact address label, and contact/demo/careers workflow
errors now use seeded CMS copy rather than hardcoded or raw API error text. The
Pricing route renders its interactive calculator from CMS plans and copy. Blog
article navigation/category/author labels come from the CMS Blog page for both
published articles and admin draft previews. CMS-internal `form-copy` sections
no longer render as public page sections. Contact, Demo, Careers listing, and
Careers job-application components no longer contain hardcoded UI-copy
fallbacks; labels, choices, and user-facing states come from CMS fields seeded
with the current wording. The admin-web TypeScript check passes. Browser review
of these latest changes is still pending. Read-only local route checks returned
HTTP 200 for Home, Pricing, Contact, Demo, and Careers, with expected CMS
headings, pricing labels, and form copy in server-rendered HTML. These checks do not
verify interactive preview controls, save/publish, or form submission
behavior. The Blog
article preview has also been updated to render the shared public navbar,
footer, and saved theme draft with responsive and light/dark controls. That UI
change still needs interactive browser review. Required-field and invalid-email
messages now use CMS fields on Contact, Demo, and Careers job application. About
and Use Cases had static parent-layout SEO metadata that overrode CMS data; those
static tags were removed. About and Use Cases JSON-LD and Pricing Product/Offer
JSON-LD now use the page snapshot passed to the shared renderer, including draft
preview content. The latest safe seed synchronized 3 seed-owned pages and
preserved 60 unchanged or customized pages. Authenticated local preview requests
confirmed the draft heading, title, description, and JSON-LD on About, Use Cases,
and Pricing (HTTP 200, noindex); no draft was saved or published. Phase 1 is not
complete.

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
application workflows are deferred and excluded from Phase 1 acceptance. The
local jobs proxy error (`404 Workspace not found`) is recorded for future
follow-up and is not a current phase blocker.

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
uppercase hero eyebrow. Careers employment-type labels and the Careers CTA
destination are also CMS-managed. The latest safe seed synchronized two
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

- The CMS seed inventory contains 63 routes: the fixed marketing/legal routes
  and 46 product detail routes. Seed synchronization preserves pages that have
  been customized.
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
- Contact, demo, and careers load their page content from CMS on the server.
  Contact and demo form labels, choices, and displayed states have CMS fields;
  form submissions remain connected to their existing APIs. Careers page copy
  and job/application interface labels have CMS fields, while jobs and
  applications remain in the job workflow. Careers is deferred from the
  current acceptance scope per user direction. The source-level direct-text
  scan found no hardcoded visible copy in active public renderers; field-level
  completeness and interactions still need review for the in-scope routes.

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
- **Page field coverage:** page templates still need a complete field-to-
  component audit. Contact and demo forms and any remaining specialized page
  controls need field-by-field verification. Careers is deferred from the
  current scope by user direction.
- **Actual-page preview:** page preview grants now capture saved draft theme,
  navbar, and footer settings and offer desktop, tablet, and mobile viewport
  controls. This behavior has not yet been rechecked in an authenticated admin
  browser session. Theme settings still have a token/sample preview, not a
  full-site interactive theme preview.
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

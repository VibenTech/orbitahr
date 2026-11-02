# OrbitaHR website CMS route and content inventory

Status: Phase 0 route/content map completed; sign-off still pending
Reviewed: 2026-11-02

This inventory was checked against the public route files, CMS seed inventory,
public page renderer, CMS API, and current CMS status document. All 63 CMS database records were preserved; 62 active public routes (16 fixed
routes plus 46 product routes) remain in the current admin inventory. The route
sweep returned HTTP 200 before the later Careers removal. The mappings below distinguish database content, live workflow data,
code-backed interface copy, draft preview behavior, and publish behavior. The
interactive review on 2026-11-01 covered Pricing, Payroll, About, Contact,
Demo, Careers, and every authenticated CMS workspace area (Pages, Design &
theme, Header & footer, Blog, Media, and Search & crawlers); observed render
states are recorded in the review findings below.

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


## Fixed CMS page routes

The 16 active fixed records below are present in `WEBSITE_CMS_SEED_PAGES` and
the platform API starter inventory. A legacy Careers database row is retained
but hidden and is not part of this inventory. “CMS page fields” means page title; hero
eyebrow, heading, description, layout, alignment, tone, size, image/alt text,
and CTA labels/URLs; ordered sections with ID, type, layout, eyebrow, title,
body, image/alt text, CTA, and repeated items; and page SEO fields (title,
description, canonical URL, noindex/nofollow, Open Graph, and Twitter fields).
Every page uses the global draft/publish model described below unless a row
calls out an exception.

| Route | Renderer and runtime source | CMS-editable fields and data sources | Preview and publish behavior |
| --- | --- | --- | --- |
| `/` | `app/(public)/page.tsx` → `CmsHomePage`; server fetch by slug `home` | CMS hero, workflow showcase, audience cards, integration carousel, testimonials, FAQs, closing CTA, and their interface labels map from the Home page record. Sections render in CMS order; the seeded order preserves the original audience-before-workflow layout. The editor exposes workflow tab label/eyebrow/description, hero design/media, feature-card image/alt/link fields, and suppresses generic layout/type/media/CTA controls for fixed Home sections with no matching renderer behavior. | Preview grant loads the draft into this same purpose-built Home layout and snapshots saved draft theme/navbar/footer. Public render reads the published snapshot. Earlier authenticated preview returned HTTP 200 with a draft-only marker and noindex, kept the draft version unchanged, and kept the published API free of the marker; API response was `no-store, private` with `noindex, nofollow, noarchive`. Chrome previously confirmed the layout at desktop and mobile. Latest SSR returned HTTP 200 with expected hero heading and centered/soft/large CMS attributes; this continuation’s browser-control host was unavailable for a fresh interactive review. |
| `/pricing` | `pricing/page.tsx` → `CmsPublicPage` plus the interactive `PricingCalculator`; shared renderer emits Product/Offer JSON-LD | CMS page fields plus `pricing.plans` (plan name/tag/monthly and annual price/currency/billing basis/seats/features/CTA), comparison groups/features/values, pricing FAQs, and `pricing-ui-copy` labels, billing units, slider markers, and trust copy. The calculator, comparison display, FAQs, and JSON-LD read the current page snapshot. | Page preview applies draft page/pricing JSON, including calculator plans and copy; JSON-LD uses the same draft. Publish snapshots all pricing content and SEO together. Page-preview grants include saved draft navbar/footer/theme snapshots. |
| `/about` | `about/page.tsx` → `CmsPublicPage`; CMS metadata helper and shared renderer emits AboutPage JSON-LD | CMS page fields and all About text/media/CTAs in sections; metadata and schema name/description/url derive from the current page CMS snapshot. | Server route draft preview with saved draft theme/header/footer snapshots; metadata and JSON-LD use the same draft snapshot; publish page snapshot. |
| `/products` | `products/page.tsx` → `CmsPublicPage`; `products/layout.tsx` supplies CMS metadata | CMS page fields; platform categories and feature cards are `feature-grid` sections/items with title, description/body, href, optional icon/image/alt text. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/use-cases` | `use-cases/page.tsx` → `CmsPublicPage`; CMS metadata helper and shared renderer emits CollectionPage JSON-LD | CMS page fields; solution groups/cards are section/item content; metadata and schema name/description/url derive from the current page CMS snapshot. | Server route draft preview with saved draft theme/header/footer snapshots; metadata and JSON-LD use the same draft snapshot; publish page snapshot. |
| `/integrations` | `integrations/page.tsx` → `CmsPublicPage` | CMS page fields; integration labels, descriptions, images, and links are section/item content where present. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/blog` | `blog/page.tsx`: CMS landing page rendered by `CmsPublicPage`, followed by published post cards | Landing hero/sections, `blog-ui-copy` article-list heading and display labels, and SEO from CMS page. Article card title, excerpt, author, category, cover/alt text, slug, publish date, and noindex come from each published blog-post snapshot. | Landing page preview uses page draft, but article cards are fetched from published posts. Post preview is a separate admin modal, not a route preview. Page and post publish operations are separate. |
| `/changelog` | `changelog/page.tsx` → `CmsPublicPage` | CMS page fields; current seed provides release/update intro copy. No separate CMS changelog-entry model is used by this renderer. | Server route draft preview; publish page snapshot. Any future release feed data has no CMS mapping here. |
| `/careers` | Removed from admin-web on 2026-11-02 per user direction. The route now returns not found and is omitted from the CMS page list, sitemap, and generated `llms.txt`. | No active editor fields or public renderer. The legacy CMS database row is retained but hidden; no database content was deleted. | Career page and all job workflows are out of scope unless the user requests them again. |
| `/security` | `security/page.tsx` → `CmsPublicPage` | CMS page fields; security claims and section text come from page content. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/press` | `press/page.tsx` → `CmsPublicPage` | CMS page fields; press copy, contact wording, and CTAs are section content. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/contact` | Server page loads CMS via `getPublishedCmsPage('contact')`; client form submits to `/api/public/contact` | CMS title/hero, `contact-info`, and `contact-form-copy` section. Form labels, address label, reply badge, required-field and invalid-email validation messages, submit/loading text, and success/error copy are editable. The existing contact endpoint receives the submitted name, email, company, subject, and message. | Server route preview applies the draft contact page; saved draft theme/header/footer are included in the preview grant. Publishing page content does not change the endpoint workflow. |
| `/demo` | Server page loads CMS via `getPublishedCmsPage('demo')`; interactive form submits to `/api/public/demo` | CMS title/hero, `demo-benefits`, `demo-agenda`, and `demo-form-copy` section. Form labels, choices, privacy/trust copy, required-field and invalid-email validation messages, and submit/loading/error/success copy are editable. Submission still uses the demo-request workflow. | Server route preview applies the draft demo page; saved draft theme/header/footer are included in the preview grant. Publishing page content does not publish demo requests. |
| `/privacy` | `privacy/page.tsx` → `CmsPublicPage`; `privacy/layout.tsx` generates CMS metadata | CMS page fields; policy text/sections are stored in page content. Last-updated wording currently sits in seeded section/hero content rather than a separate date field. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/terms` | `terms/page.tsx` → `CmsPublicPage`; `terms/layout.tsx` generates CMS metadata | CMS page fields; terms text/sections are stored in page content. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/cookies` | `cookies/page.tsx` → `CmsPublicPage` | CMS page fields; policy sections are stored in page content. The page’s analytics/cookie statements need to stay aligned with actual site scripts/settings. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |
| `/gdpr` | `gdpr/page.tsx` → `CmsPublicPage` | CMS page fields; data-rights content and sections are stored in page content. | Server route draft preview with saved draft theme/header/footer snapshots; publish page snapshot. |

## Product detail routes

All 46 routes share `app/(public)/products/[slug]/page.tsx` and
`CmsPublicPage`; `products/[slug]/layout.tsx` derives metadata by CMS slug. The
seed converts each `FEATURES_DATA` entry into a CMS page: hero heading and
description; one content section per feature highlight (eyebrow/category,
highlight title and description); a stats section with label/value pairs; and an
FAQ section when the product seed has FAQs. SEO title, description, canonical,
index/follow, Open Graph, and Twitter fields follow the common page schema.
These values are copied into CMS drafts at seed/import time; public runtime
reads the published page API and has no `FEATURES_DATA` fallback in this
renderer. Missing/unpublished CMS content resolves to not-found.

For every product route, page preview uses its draft grant through the server
page helper and applies draft content/SEO. Publishing snapshots that product
page's current draft and SEO. Page-preview grants include saved draft
navbar/footer/theme snapshots. There is no product-specific publishing
workflow separate from the page CMS.

`/products/employee-directory`, `/products/org-chart`,
`/products/document-vault`, `/products/asset-management`,
`/products/global-compliance`, `/products/live-dashboard`,
`/products/employee-self-service`, `/products/team-view`,
`/products/attendance`, `/products/leave-management`,
`/products/shift-scheduling`, `/products/timesheets`,
`/products/qr-biometric`, `/products/overtime-approval`, `/products/payroll`,
`/products/expense-management`, `/products/benefits`,
`/products/leave-encashment`, `/products/payslip-generation`,
`/products/multi-currency-support`, `/products/tax-compliance`,
`/products/performance-reviews`, `/products/okr-tracking`,
`/products/succession-planning`, `/products/workforce-planning`,
`/products/wellness`, `/products/pulse-surveys`,
`/products/disciplinary-actions`, `/products/recognition-badges`,
`/products/job-postings`, `/products/applicant-tracking`,
`/products/interview-scheduling`, `/products/offer-letter-automation`,
`/products/onboarding-tasks`, `/products/employee-offboarding`,
`/products/project-management`, `/products/task-management`,
`/products/internal-messaging`, `/products/company-announcements`,
`/products/knowledge-base-soon`, `/products/hr-analytics`,
`/products/custom-report-builder`, `/products/audit-logs`,
`/products/system-configuration`, `/products/multi-tenancy`,
`/products/webhooks-api`.

## Dynamic and workflow routes

| Route pattern | Renderer and current data source | Editable fields | Preview behavior | Publish behavior |
| --- | --- | --- | --- | --- |
| `/blog/[slug]` | `blog/[slug]/page.tsx` loads the published post and Blog page display copy; `CmsBlogArticle` renders both | Blog post draft fields: title, slug, excerpt, Markdown body, author, category, tags, cover image URL/alt text, SEO title/description, noindex. The Blog page owns the back-link label, default category label, and author prefix. Published date is generated by publishing. | Admin preview is an in-panel modal rendering the draft with `CmsBlogArticle`, Blog page draft labels, shared public navbar/footer, and saved draft theme. Desktop/tablet/mobile and light/dark controls are available. No temporary public article URL/draft token is provided. Public route reads published post and published Blog page display copy. | Save creates/updates a versioned draft; publish copies draft to the published snapshot and updates published slug/time; archive removes it from public listing/route; restore returns archived item to editable state. Public blog index lists published posts only. |
| `/careers/[id]` | Removed from admin-web on 2026-11-02; no route or application detail UI remains. | No active CMS fields or renderer. | Requests are not served by a job-detail route or generic CMS fallback. Career job workflow is out of scope unless requested again. |
| `/<custom-route>` (one or more path segments) | `app/(public)/[...slug]/page.tsx` resolves the exact path with `/api/public/content/by-route`; `CmsPublicPage` renders the page | CMS page title, common hero/section fields, and SEO fields. Custom routes created in CMS start with a custom-page template and generated slug. Reserved roots and duplicate paths are rejected by the create API. | Same server-side page preview grant as fixed CMS pages; preview is route-specific, private, uncached, and expires after 10 minutes. | Save draft creates revisions; publish snapshots the page and makes the custom route public. Public route is unavailable until a published snapshot exists. |

## Shared preview, save, and publish behavior

- **Page draft/save:** admin page editor writes a structured page title, content,
  and SEO object through `PUT /api/platform/cms/pages/:slug/draft`, with an
  expected draft version. API validation checks field types/lengths, section
  count and types, supported layout/kind values, URLs, SEO values, pricing
  values, and FAQs. Save creates a new draft version and revision; it does not
  change the public snapshot.
- **Page preview:** the admin requests a preview grant containing the current
  editor title/content/SEO. The grant expires after 10 minutes. The public
  route reads the `cms_preview` cookie and server preview API, returns no-store
  and noindex content, and renders the route component. Server-rendered CMS
  routes use this behavior. Contact and Demo server-load CMS page data and can use
  the grant draft. The Blog article editor uses an in-panel draft modal rather
  than a route preview. Careers routes and the public jobs proxy were subsequently
  removed from admin-web; the legacy CMS row remains hidden.
- **Publish:** `POST /api/platform/cms/pages/:slug/publish` copies the current
  draft title/content/SEO to published fields in one transaction, advances the
  published version, marks the page published, and timestamps it. The public
  CMS APIs expose published snapshots only and use short revalidation/cache
  windows. Page publishing does not publish global theme/chrome or functional
  workflow records.
- **Shared settings:** navbar/footer and theme each have independent draft,
  published snapshots, and revisions. Their dedicated previews use the draft
  components/settings. Page-preview grants snapshot the saved draft navbar,
  footer, and theme when the grant is created. The iframe combines those
  settings with the current page draft, and viewport controls switch among
  desktop, tablet, and mobile widths.
- **Public data source:** fixed and dynamic CMS page renderers fetch from the
  platform CMS public API. Seed/import code supplies initial content and does
  not act as a request-time fallback for the generic CMS page renderers.
  `form-copy` sections hold UI labels for route components and are excluded from
  generic public section output.

## Public SEO/crawler output routes

| Route | Renderer/data source | Editable fields/data source | Preview and publish behavior |
| --- | --- | --- | --- |
| `/sitemap.xml` | Next metadata sitemap generator in `app/sitemap.ts` | Reads published CMS page inventory and published blog posts, but merges them with a code-defined static route and product inventory. Uses CMS canonical/noindex/published date for matching records and includes eligible custom routes/posts. | No sitemap preview or CMS URL inspection screen. Page/post publish state affects included records, but built-in routes can remain through static fallback. Generated with 60-second revalidation. |
| `/robots.txt` | `app/robots.ts` Next MetadataRoute | Reads `robotsGroups` from Search & crawlers settings; falls back to code-defined rules if the CMS API is unavailable. Sitemap host URL is code-configured. | Settings UI previews robots text, but save writes crawler settings directly (no separate draft/review/publish snapshot). Public output is cached. |
| `/llms.txt` | `app/llms.txt/route.ts` dynamic text response | Reads title, description, curated links, and include-published-pages option from Search & crawlers. If enabled, it appends published pages and blog posts excluding noindex items. Uses code defaults if settings/content API is unavailable. | Settings UI previews llms text, but save writes crawler settings directly (no separate draft/review/publish snapshot). Route response caches for 300 seconds. |

## Shared site elements

| Element | Current source | Phase 1/4 audit |
| --- | --- | --- |
| Navbar and footer | Global Header & footer settings, published snapshot | Separate editor and draft component preview; page-preview grants snapshot saved draft chrome at creation. Navigation menus/groups/links/actions, screen-reader labels, footer columns, social/legal links, and external-link announcements are editable. Older stored settings are normalized with compatibility defaults. Publish updates shared snapshot independently of pages. |
| Theme | Global Design & theme settings, published snapshot | Separate token/sample preview; page-preview grants snapshot saved draft theme at creation. Published theme applies globally through shared CSS variables. Publish updates shared snapshot independently of pages. |
| SEO metadata | Per-page SEO object; global head management is planned | Page SEO fields are described above. Global default tags/scripts and their precedence are Phase 4 scope; not currently available in CMS. Page metadata publishes with page content. |
| `robots.txt` | Search & crawlers settings | User-agent groups, allow/disallow paths; settings save directly and output reads settings with code fallback. |
| `llms.txt` | Search & crawlers settings | Title, description, curated links, include-published-content flag; settings save directly and output reads settings with code fallback. |
| `sitemap.xml` | Generator combines CMS inventory with code-defined routes | Published page/post metadata affects output; no CMS screen currently inspects or edits sitemap inclusion. Admin sitemap controls and sole CMS source of truth are planned for Phase 4. |

## Phase 0 decisions recorded

- **Pricing:** CMS scope is public marketing website pricing only. Tenant
  subscription plans, entitlements, and billing prices remain out of scope.
- **SEO outputs:** include automatically generated and CMS-inspectable sitemap,
  `robots.txt`, and `llms.txt`. Other optional outputs are out of scope unless
  separately approved later.
- **Schedule:** leave delivery dates unassigned. Repository inspection found no
  `CODEOWNERS` file or capacity plan. Named owners and available capacity need
  user confirmation; Git authorship is not used as a staffing assignment.

## Phase 0 closeout

The master and tenant databases had no pending migrations; the local seed
preserved all 63 website CMS page records. A 62-route sweep (16 fixed routes
other than `/`, plus 46 product routes) returned HTTP 200; `/` was separately
confirmed HTTP 200. CMS workspace, theme, header/footer, and search settings
routes also returned HTTP 200. Interactive browser review confirmed that the
authenticated Pages editor loads all 63 records and that Header & Footer and
Design & theme load populated controls and draft/live revision status. The
header/footer preview rendered the shared public navbar and footer components
with current draft settings; the theme screen rendered its global design
controls and sample preview. Blog loaded its article editor, formatting toolbar,
metadata fields, and a working in-panel draft preview; no articles exist yet.
Media loaded its upload and search controls but the library has no images.
Search & crawlers loaded `robots.txt` and `llms.txt` controls with generated text
previews and a public `llms.txt` link; a sitemap inspection screen is absent.
Crawler changes use a direct Save and publish action, without a draft/review
state. The initial browser snapshot showed no page body, but the full document
rendered after refreshing the browser review state; the reported spinner was not
reproducible once the active app and browser document were refreshed. The Pages editor review
covered the Content, Hero & design, Page layout, SEO & social, and Revisions
panels; editable FAQ and form-copy fields; block insertion options; CMS pricing plans,
comparison rows, and pricing FAQs; revision listings; clean page switching;
and a private actual-page preview rendering the shared navigation and footer.
No editor data was saved or published during this review. This confirms screen
availability and selected preview behavior, not every control or end-to-end save
and publish path. The route mapping covers implemented route families; public
visual rendering was sampled on representative pages rather than every route.
The temporary article title and body used to verify its preview existed only in
the unsaved browser editor state and were discarded when navigating to Media. A real interaction bug
was found: switching away from a clean Home page incorrectly warned about
unsaved changes because its switch guard compared raw content instead of using
the shared normalized dirty check. The guard now uses the shared check. Browser
verification confirmed clean page switching no longer prompts, while a
temporary title edit marked the draft unsaved and enabled Save; that edit was
reverted without saving.

The initial public-page review on 2026-11-01 captured loading/empty states on
Contact, Careers, and the left side of Demo. After Phase 1 server-loading changes,
Chrome review on 2026-11-02 confirmed Contact displays its CMS hero, contact
details, and editable-copy form; Demo displays CMS intro, benefits, agenda, and
form; Careers displays its CMS hero and search while the jobs API reported HTTP
404. The source issue was the missing admin proxy and unmounted tenant route.
Both are now implemented, and the stale controller was updated to the current
Prisma job schema. Admin-web and tenant-api TypeScript checks pass. Runtime
integration is not yet verified because tenant-api was not listening on port
4002. The application proxy reads its secret from the server-only
`ORBITAHR_PUBLIC_JOBS_APPLY_SECRET` variable; form submission remains
unverified. The Careers page keeps its CMS content visible during job
loading/errors.
The pages that did render used serif display headings while the admin and shared
navigation use sans-serif; this may be intentional public typography, but it
should be compared against the approved website design before sign-off. CMS metadata now removes a trailing OrbitaHR suffix before the root title
template adds the brand. Chrome confirmed the Contact tab title is now
`Contact | OrbitaHR`; the About, Demo, and Careers titles use the same helper.

After the route review, Phase 1 moved Pricing calculator labels and plan data,
contact address and workflow messages, and Blog article display labels into CMS
page content. The pricing calculator receives plan data from the page renderer;
article draft preview receives Blog page draft labels, while the public article
route uses published Blog page labels. Admin-web TypeScript validation passed
after these edits and the local seed synchronized the Blog page. Browser
verification of these latest changes could not be repeated: the
browser-control host was unavailable and the local web/API services were not
running. A follow-up removed remaining hardcoded copy fallbacks from Contact,
Demo, Careers listing, and Careers application UI; those labels, choices, and
messages now come from their seeded CMS form-copy fields. Required-field and
invalid-email messages are CMS-managed on Contact, Demo, and Careers application
forms. Admin-web TypeScript validation passes; the local seed synchronized 3
seed-owned pages and preserved 60 unchanged or customized pages. Authenticated
HTTP preview checks rendered a temporary unsaved draft marker on Home, Pricing,
Contact, Demo, Careers, About, and `/products/attendance`, all with HTTP 200 and
noindex metadata. Home included the saved global navbar/footer settings; its
published API response did not contain the preview marker and its draft version
was unchanged. Additional published-route requests returned 200 for the same
routes plus the expected CMS headings, pricing labels, and form copy. Interactive
preview controls, form validation, save/publish, and form submission checks
remain outstanding.

The subsequent metadata/structured-data check used short-lived authenticated
preview grants for About, Use Cases, and Pricing. Each public route returned
HTTP 200 and rendered the temporary draft heading, SEO title/description, and
draft JSON-LD with `noindex`; the public content was not saved or published.

The route-by-route renderer/field/data-source/preview/publish mapping is complete
in this document at source and route-family level. Separate per-route owner and
migration-status assignments are not included. Exhaustive per-route visual
verification and end-to-end verification of every editor save/publish path have
not been performed. Dates remain unassigned as requested; actual team capacity
and owners have not been confirmed. The roadmap contains a role-lane matrix for
those assignments; repository evidence did not establish individuals or their
availability. Phase 0 is in progress and is not signed off.

## Latest Phase 1 verification (2026-11-02)

The live published theme endpoint returned the brand palette (`#098A9E` teal,
`#040B32` navy) and Inter typography. Theme CSS was corrected so teal remains
the action color, navy remains the accent/text color, the default body/heading
font stacks do not form a CSS variable cycle, and CMS heading overrides do not
replace typography on existing designed public pages. Server-rendered Home HTML
contains the expected brand tokens and Home hero. TypeScript validation and
`git diff --check` pass.

The authenticated temporary Home preview check was repeated against the live
services: the page rendered HTTP 200 with the draft marker and noindex; the
preview API used `no-store, private` and `noindex, nofollow, noarchive`; the
draft version stayed unchanged and the published API stayed free of the marker.
Ten representative public route requests returned HTTP 200 at the time, including
Home, Pricing, About, Platform, Attendance, Contact, Demo, Blog, and two Careers
routes. Careers requests were incidental and are excluded from Phase 1; their
HTTP responses did not verify a job record or application workflow.

Per the user's direction, Careers was subsequently removed from admin-web:
career routes, job listing/detail/application UI, and the public jobs proxy are
gone; the stale CMS row is hidden and retained without database mutation.
Interactive Chrome review on 2026-11-02 opened the authenticated CMS,
loaded all 63 grouped page records at that time, and opened Home's actual page
preview. The later Careers removal leaves 62 active records in the editor.
The preview rendered the public navbar, Home sections, and footer. Desktop and
mobile preview controls both rendered their selected layouts. The preview took
about one second to finish loading after opening. The Blog article modal,
in-scope form validation/submission, and save/publish interaction remain
unverified.

A follow-up field mapping pass connected Home hero layout/alignment/tone/size
and optional media to its public component; Home feature-card media, alt text,
and destinations now reach custom/generic card renderers; audience images,
integration destinations, testimonial destinations, and workflow tab copy are
passed to their dedicated components. Home generic section type/layout/image/CTA
controls with no supported custom-renderer mapping are hidden. Form-copy keys
are stable and their display text is editable; unsupported block-level image
and CTA inputs are hidden. Pricing JSON-LD unit text reads the CMS billing unit. The Home SSR returned HTTP 200 with its
CMS hero attributes; interactive review of these latest changes remains open
because the browser-control host was unavailable. Admin-web TypeScript and
`git diff --check` pass.

A source-level scan of all public route files and renderer components found no
literal visible page-copy nodes in active renderers. The only JSX literals
identified were in unreferenced legacy components (`PublicInfoPage` and
`HeroShowcase`); the remaining route literals are not-found metadata fallbacks.
In-scope public route body text is sourced from page snapshots or published
blog posts. The scan does not verify the completeness of every
individual editable field or visual detail.

## Sources reviewed

- `apps/admin-web/app/(public)/`
- `apps/admin-web/lib/cms-seed.ts`
- `apps/admin-web/lib/features-data.ts`
- `apps/admin-web/components/cms-public-page.tsx`
- `services/platform-api/src/routes/cms.ts`
- `docs/WEBSITE_CMS_PLAN.md`
- `docs/WEBSITE_CMS_REMAINING_WORK.md`
- `docs/WEBSITE_CMS_IMPLEMENTATION_ROADMAP.md`

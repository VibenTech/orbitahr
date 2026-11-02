# OrbitaHR website CMS: partial and pending work

Status recorded: 2026-11-02

This document lists only work that is partly implemented or not implemented.
It is intended for review before these items are prioritized or started.
After each implementation phase, update this list and the other CMS planning
documents to reflect delivered work, verification results, and remaining gaps.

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

The user selected the website before CMS work as the visual reference. Page
structure uses `afb1cd2`; approved branding uses the later pre-CMS commit
`2bd889d` (teal/navy/white, sans-serif typography, and actual image logos).
Using `afb1cd2` for branding had incorrectly restored the old purple palette
and legacy SVG logo; this regression was corrected on 2026-11-03. Preserve
the approved layout, responsive styles, typography, colors, animations, and interactions.
CMS work may change text/content; design changes need explicit user direction.

The original About, Platform, Solutions, product detail/console illustrations,
Pricing comparison/FAQ/calculator, Contact, Demo, informational, and legal page
markup now lives in `apps/admin-web/components/original-pages/`. Home, navbar,
footer structure follows the original layout. Hero CSS, theme behavior, shared
public CSS and logo images follow the approved `2bd889d` branding baseline. Careers remains removed as previously requested. Blog entries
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


## Partially implemented

### Page content coverage

- Complete the field-to-component audit for every in-scope route. The route renderer,
  current CMS field, source, preview, and publish map is recorded in
  `docs/WEBSITE_CMS_ROUTE_INVENTORY.md`; the remaining audit must verify that
  every visible editor field reaches the public renderer and the correct draft.
- Move remaining static sections, detailed product copy, and form text into the
  CMS, including field labels, consent copy, and success messages.
- Source-level JSX copy scan (2026-11-02) covered the public route files and
  renderer components. Active pages render their body copy from CMS snapshots,
  workflow data, or published blog records; the scan found no literal visible
  page-copy nodes in the live route renderers. Literal copy remains in two
  unreferenced legacy components (`public-info-page.tsx` and
  `hero-showcase.tsx`) and in not-found metadata fallbacks. The unused legacy
  components are not routed or imported. This source scan does not replace
  rendered review of every page or verification of every editor field.
- Contact and demo now server-render CMS page content. CMS fields
  cover their primary form labels, choices, and displayed states. Contact and
  demo retain their existing submission APIs. Per the user's current scope,
  Careers page and job workflows were removed from admin-web per user direction.
  The legacy CMS database row is hidden and retained; it was not deleted.
  Pricing plan values and
  calculator labels are
  also CMS-managed and the calculator renders from the page's current published
  or preview data. Blog article navigation/category/author labels now read from
  Blog page CMS data in public articles and admin draft previews. Contact and
  Demo components no longer use hardcoded UI-copy fallbacks; their labels,
  choices, and messages resolve from seeded CMS fields, including required-field
  and invalid-email validation copy. Audit in-scope routes for any remaining hardcoded visitor-facing copy
  and verify Contact and Demo form submissions end to end. About
  and Use Cases no longer have hardcoded parent-layout SEO metadata. About and
  Use Cases JSON-LD and Pricing Product/Offer JSON-LD now derive from the page
  snapshot passed to the renderer, so previews reflect draft content. The
  authenticated local preview rendered temporary draft heading/title/description
  and JSON-LD for About, Use Cases, and Pricing with HTTP 200 and noindex; no
  page was saved or published. A source scan found no literal visible body-copy
  nodes in active public renderers; remaining work is semantic field-to-
  component verification and interactive review of in-scope forms. The latest
  UI-copy fallback removal still needs browser review; field coverage for
  remaining dedicated page components is not complete.

- Shared Header & footer accessibility labels are now editable in CMS settings
  and passed to the public components. This covers desktop/mobile navigation,
  brand-home link, footer/social/legal navigation labels, and external-social
  link announcements. Existing settings are normalized with compatibility
  defaults. Interactive save/publish and screen-reader review are still pending.
  Admin-web and tenant-api TypeScript checks pass; platform-api still has
  existing Prisma JSON typing errors elsewhere in its CMS handlers.

- Home's original purpose-built visual layout has been restored and connected to
  its CMS record for hero, workflow showcase, audiences, integrations,
  testimonials, FAQ, CTA, and interface copy. It renders sections in CMS order;
  the seed order preserves the original audience-before-workflow sequence. The
  original sans-serif Home heading and uppercase eyebrow styling were restored
  and checked in Chrome. The Careers page and job-detail/application UI were
  subsequently removed from admin-web. The latest seed synchronized two
  seed-owned pages and preserved 61 unchanged or customized pages. An
  authenticated temporary draft preview passed the SSR isolation check
  (HTTP 200, noindex, private/no-store API response, unchanged draft version,
  and no published API leak). A direct-text source scan is complete; the
  semantic field-to-component audit remains. Editor preview controls,
  save/publish behavior, and in-scope
  form workflow checks remain outstanding. Careers and job workflow support
  was removed from admin-web per the user's current scope; the legacy CMS row is
  hidden and retained in the database.

### Page builder and previews

- The page editor supports approved section types and button-based reordering,
  but not drag-and-drop or free-form composition.
- Add duplicate, hide/show, and nested-section controls.
- Add page templates and reusable blocks.
- Page-preview grants snapshot saved draft theme, navbar, and footer alongside
  page draft data. Desktop/tablet/mobile viewport controls are implemented.
  Blog article draft preview now renders the shared public navbar/footer and
  saved CMS theme with responsive and light/dark controls. Authenticated HTTP
  preview checks rendered unsaved draft content for Home, Pricing, Contact,
  Demo, Careers, About, and `/products/attendance`; preview metadata was noindex,
  Home included the saved global settings snapshot, the public API stayed on its
  published snapshot, and the draft version did not change. Browser review of
  viewport controls, the Blog article modal, and validation behavior remains
  pending; Chrome review so far covered the restored Home layout and typography.
  Theme preview
  remains token/sample UI rather than a full public page.

- Interactive Chrome review on 2026-11-02 confirmed the CMS Pages workspace
  loaded all 63 grouped records before the later Careers removal. The editor now
  shows 62 active records. Home's actual preview rendered the public navbar,
  page sections, and footer. Desktop and mobile preview controls were
  exercised successfully after the initial loading state. Blog article preview,
  in-scope form validation/submission, and save/publish interaction still need
  review. Per user direction, the Careers page and job-detail/application UI,
  public jobs proxy, CMS seed/list entry, sitemap entry, and generated
  `llms.txt` entry have been removed from admin-web. The old CMS database row
  is hidden and retained; it was not deleted. The tenant recruitment workflow
  remains separate.

### Rich text and editorial taxonomy

- Blog body editing uses Markdown with a small formatting toolbar. Replace or
  augment it with a visual rich-text editor for blog and long-form page content.
- Categories and tags are text fields on posts; they are not managed as
  reusable taxonomies with their own admin screens or public archive controls.

### Theme coverage

- Global theme controls exist, but not every public component consumes every
  configured token. Audit component coverage and connect the remaining shared
  styles.
- The published palette now maps teal to primary actions and navy to brand text;
  dark-mode actions use the brighter teal. The global serif heading override
  was scoped to CMS-built pages and blog articles so existing designed pages
  retain their own typography. Default theme typography is Inter. TypeScript
  validation and server-rendered Home HTML confirmed these tokens. Continue the
  component-coverage audit and full-page theme preview.
- Add a representative full-page preview for light and dark theme settings.
- Per-component styling controls are not available.

### SEO generation

- Add global head settings so authorized editors can manage multiple default
  meta tags and approved site-wide scripts, including Google Tag Manager
  configuration. Include draft preview, publish, permission checks, audit
  history, page-level metadata precedence, and supported GTM placements.
- The sitemap is generated from CMS pages and posts, but still merges a
  code-defined route inventory and has no CMS screen for sitemap-specific
  inspection and management. Add a Sitemap screen under Search & crawlers to
  inspect generated URLs/XML, canonical/index status, last-modified dates, and
  generation or delivery errors, with links to the relevant page/post SEO
  fields.
- Some sitemap dates and fallback behavior remain code-defined.
- Make the published CMS inventory the sole source of sitemap URLs and remove
  the route fallback after validating route coverage. Regenerate automatically
  after publish, unpublish, archive, slug, canonical, noindex, or inclusion
  changes. Editors manage membership through these content settings rather than
  editing generated XML directly.
- Search & crawlers currently exposes robots.txt and llms.txt settings; other
  SEO/discovery outputs are not managed there.

### Media management

- Media upload, search, alt text, and usage-aware deletion exist. Images are
  stored in the database with an 8 MB limit.
- Folders, transformations, a broader asset reference report, and object
  storage are not available.

### Pricing boundary

- Website pricing is managed in the CMS. The product's commercial plan
  catalogue, tenant entitlements, subscription terms, and billing prices are
  outside the current CMS implementation.
- Decide whether commercial pricing should be added. If so, define its own data
  model, permissions, migration, and effect on existing customer contracts.

## Fully pending

These capabilities do not yet have an implementation in the CMS.

### Publishing and governance

- Scheduled publishing with a durable job, retry behavior, idempotency, and
  visible failures.
- Editorial review and approval states/workflow.
- Redirect management for changed or retired routes, including conflict and
  loop validation.
- CMS activity/audit history for edits, approvals, publishing, restores, and
  settings changes.
- CMS-specific Owner, Editor, and Publisher roles with granular permissions.

### Publishing reliability

- Durable cache invalidation/outbox with retry state and delivery visibility.
- A recovery/status view for publication and cache-delivery failures.

### Advanced page-building tools

- Drag-and-drop section reordering.
- An editor-controlled section library that can be extended without application
  changes; new rendering components will still require developer work.
- Full page template application and reusable section/template management.

### Additional SEO and discovery outputs

- Sitemap inclusion controls, generated-file health checks, and complete
  removal of code-defined route fallbacks remain planned.
- `llms-full.txt`, RSS, search ownership verification, `site.webmanifest`,
  favicon/icon, and default social-image management are deferred beyond the
  currently approved scope (sitemap, `robots.txt`, and `llms.txt`).

### Media infrastructure

- Move website media bytes from PostgreSQL to dedicated object storage while
  retaining stable public URLs and usage protection.

## Phase 0 decisions and remaining review

- Pricing scope is public marketing website pricing only; tenant commercial
  plans and billing prices remain outside the CMS.
- SEO output scope includes the auto-generated/inspectable sitemap,
  `robots.txt`, and `llms.txt`. Other optional outputs require separate review.
- Delivery dates remain unassigned. Repository inspection found no
  `CODEOWNERS` or capacity plan. Named owners and weekly capacity remain
  unconfirmed; Git commit authorship is not treated as ownership.
- The requested Phase 0 route map is complete in
  `docs/WEBSITE_CMS_ROUTE_INVENTORY.md`, including renderer, editable fields,
  content source, preview behavior, and publish behavior for each public route.
  Phase 0 route mapping and screen-level interactive CMS editor review are
  complete. End-to-end save/publish verification remains open. Chrome review
  covered Pages, Design & theme, Header & Footer, Blog, Media, and Search
  & crawlers. It verified page fields, hero/design, block layouts and FAQs,
  SEO/social, revisions, pricing content, clean page switching, actual-page and
  shared-element previews, article draft preview, media controls, and crawler
  previews. A false unsaved-changes warning on clean page switches was fixed and
  verified. The blog has no articles, the media library has no images, crawler
  changes publish directly, and there is no sitemap inspection screen yet. The
  initial public review found Contact and Careers loading states and missing
  left-side content on Demo. Phase 1 server-loading changes have since made
  their CMS copy visible. Careers page content is recorded in the route
  inventory, while its listing, job detail, and application workflows are
  deferred per the user's current scope and are not Phase 1 acceptance items.
  Verify editor save/publish paths and confirm team capacity/owners before
  signing off Phase 0.


Branding correction verified locally on 2026-11-03: Chrome showed the real
OrbitaHR logo in light and dark modes on the CMS-connected pricing page. Both
logo URLs returned HTTP 200; 48 original-layout/content-binding checks passed
and admin-web TypeScript passed. This does not sign off the remaining complete
responsive and publishing-workflow acceptance tests.

Latest main verification — 2026-11-03: fetched `origin/main` at `0c55b34`.
This is the authoritative visual reference, including the newer pricing toggle
fix (equal-width buttons, stable width, white selected labels and solid active
background). Applied those exact styles to the CMS-connected calculator.
Sixteen branding components/assets and the public global CSS prefix match main.
Calculator regression markup is generated from main, with CMS content bindings
retained in the implementation.

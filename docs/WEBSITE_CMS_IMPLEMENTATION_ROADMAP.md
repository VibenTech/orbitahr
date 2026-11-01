# OrbitaHR website CMS implementation roadmap

Status: active implementation plan
Prepared: 2026-11-01; progress updated 2026-11-02
Related status inventory: `docs/WEBSITE_CMS_REMAINING_WORK.md`

This roadmap sequences the remaining CMS work from the current implementation.
It gives each phase a goal, deliverables, dependencies, and acceptance criteria.
No dates or delivery estimates are assigned until scope and team capacity are
confirmed.

**Start gate:** pricing is limited to marketing website pricing; sitemap,
`robots.txt`, and `llms.txt` are in scope; dates remain unassigned. The user has
authorized Phase 1. Named owners and weekly capacity remain unconfirmed and
must be recorded when supplied.

## 1. Objective

Complete a reliable, WordPress-like CMS workflow for the public OrbitaHR
website. Editors should be able to manage supported page content, shared site
elements, visual styles, blog posts, and SEO settings through the admin, preview
the real public layout, and publish changes safely.

The CMS will provide approved blocks and templates. Developers will continue to
implement new rendering components and integrations; editors will compose pages
from those supported components without editing application source.

## 2. Current baseline

The repository already has page drafts and revisions, grouped page navigation,
custom page creation, section forms, a hero editor, website pricing, blog
publishing, database-backed media, crawler settings, a private route preview,
global theme settings, and global header/footer settings.

The current gaps and their detail are listed in
`docs/WEBSITE_CMS_REMAINING_WORK.md`. The first implementation task is to verify
that inventory against the running admin and public site, then update it if
needed. This avoids planning from stale assumptions.

## 3. Scope and boundaries

### Included

- Complete field coverage for the existing public website routes and forms.
- Accurate previews for page content, global header/footer, and theme drafts.
- An expanded block editor, reusable blocks/templates, and visual rich-text
  editing for long-form content and blog articles.
- Safe publishing controls: roles, review, audit history, scheduling,
  redirects, and reliable cache invalidation.
- CMS controls and validation for the agreed SEO and discovery outputs.
- Global head management for default meta tags and approved site-wide scripts,
  including Google Tag Manager configuration.
- Object storage for website media, with a safe migration from database bytes.

### Separate scope decision

The current CMS owns the public marketing website's pricing data. It does not
own tenant subscription prices or commercial entitlements. If commercial plan
management is required, define a separate model, authorization policy, migration
and contract-change behavior before adding it to this roadmap.

### Not included by default

- Arbitrary custom code, scripts, or CSS authored in the page editor.
- Tenant HR content or tenant media management.
- Automated Google/Bing account actions that require credentials or external
  service integrations.

## 4. Delivery sequence

### Phase 0 — Verify baseline and finalize decisions

**Goal:** agree on what the CMS must support before adding more editor features.

**Decision record (2026-11-01)**

- Pricing scope is public marketing website pricing only. Tenant subscription
  plans, entitlements, and billing prices remain outside this CMS roadmap.
- SEO output scope includes the automatically generated/inspectable sitemap,
  `robots.txt`, and `llms.txt`. Other optional outputs are not included unless
  separately approved.
- Schedule decision: delivery dates remain unassigned. Actual team capacity and
  named owners are not yet confirmed.

**Team capacity and ownership confirmation**

The repository contains no `CODEOWNERS` file or team capacity plan. Git commit
authorship is not treated as an assignment. The following responsibility lanes
are proposed for confirmation; no person or availability is assumed.

| Phase | Responsibility lanes to assign | Named owner(s) | Capacity (hours/week or allocation) |
| --- | --- | --- | --- |
| 0 — Baseline and sign-off | Product/content decision owner; CMS technical lead; review/QA owner | Unconfirmed | Unconfirmed |
| 1 — Content mapping and previews | Public-site frontend; CMS/API; content reviewer; QA | Unconfirmed | Unconfirmed |
| 2 — Visual editor and reusable content | Admin frontend; CMS/API; design/content; QA | Unconfirmed | Unconfirmed |
| 3 — Publishing governance | Platform/API; admin frontend; security/operations; QA | Unconfirmed | Unconfirmed |
| 4 — SEO and discovery | SEO/site owner; CMS/API; admin frontend; security/operations | Unconfirmed | Unconfirmed |
| 5 — Media object storage | Infrastructure/storage; CMS/API; admin frontend; security | Unconfirmed | Unconfirmed |
| 6 — Theme coverage and rollout | Public-site frontend; design; QA; release/operations | Unconfirmed | Unconfirmed |

Confirm the people assigned to each lane and their available weekly capacity.
Dates remain unassigned. Until this record is completed, the roadmap does not
claim that team capacity or named owners have been confirmed.

**Work**

1. Review the current CMS status document against the admin and public routes.
2. Create a route inventory for every public page, product slug, blog route,
   form, metadata field, and shared site element.
3. For each route, record the current renderer, code-backed content, CMS fields,
   data source, public preview behavior, and publication behavior.
4. Confirm the pricing boundary: marketing website prices only, or a separately
   designed commercial plan system.
5. Confirm which optional SEO files are required for this site. The sitemap is
   required and will be generated automatically from published CMS content.
6. Record named owners and available capacity for each phase. Keep dates
   unassigned as requested; do not invent an estimate where capacity is unknown.

**Deliverables**

- Repository-reviewed route/content inventory in
  `docs/WEBSITE_CMS_ROUTE_INVENTORY.md`, with route-by-route renderer, editable
  fields, data source, preview behavior, and publish behavior. Screen-level
  browser review of all CMS areas is recorded; exhaustive save/publish-path
  verification remains open.
- Accepted scope for CMS page coverage, SEO files, pricing boundary, and editor
  capabilities.
- Named phase owners and available capacity remain pending user input. The user
  indicated they will provide this information; nothing has been assumed or
  recorded yet. Delivery dates remain unassigned as requested.

**Acceptance criteria**

- Every current public route has an owner, content source, and migration status.
- No requirement is marked complete based solely on seed data; its editor,
  public renderer, and publish behavior are all identified.

**Phase 0 status: in progress; not 100% complete.** The route-by-route
renderer/field/data-source/preview/publish map, scope decisions, seed/migration
check, HTTP route sweep, and interactive review are recorded in
`docs/WEBSITE_CMS_ROUTE_INVENTORY.md`. In Chrome, the authenticated CMS Pages
editor loaded all 63 records. Pages, Design & theme, Header & Footer, Blog,
Media, and Search & crawlers were reviewed, including page content, hero/design,
layout/FAQ, SEO/social, revisions, pricing, actual-page and shared-element
previews, article draft preview, media controls, and crawler previews. A false
unsaved-changes prompt on clean page switches was fixed and verified; no data
was saved or published. This was a screen-level review, not exhaustive end-to-end
verification of every editor workflow or public route rendering. Public review
still found Contact and Careers loading states and missing left-side content on
Demo; these need resolution and follow-up review. Actual team capacity and owners also remain
unconfirmed. Dates remain unassigned as requested.

**Phase closeout**

- Before a phase is reported complete, update all CMS planning and status
  documents to reflect the implementation. Record the delivered work, the
  verification performed and its outcome, remaining gaps, and any changes to
  later phases. Keep the roadmap, current-status inventory, and remaining-work
  list consistent with the repository.

### Phase 1 — Finish content mapping and real previews

**Status: in progress (started 2026-11-02).** Contact, Demo, and Careers now
load CMS page data on the server and have seeded CMS fields for form/interface
copy. Contact and Demo keep their existing submission APIs; Careers job and
application data stays in its workflow. Page preview grants now snapshot saved
draft theme/navigation/footer settings, and viewport controls support desktop,
tablet, and mobile widths. Admin-web TypeScript validation passed; the local
preview-settings migration and seed ran successfully. Contact, Demo, and
Careers was visually rechecked; its public jobs integration has now been wired
through a dedicated admin-web proxy to the tenant API, and the tenant API mounts
its tenant-aware public-jobs router. The API reads open listings from the
default workspace and writes applications using the current job schema. The
Careers client maps listing payload and multipart form fields to that contract.
Both admin-web and tenant-api TypeScript checks pass. Runtime verification is
pending because the tenant API was not listening on port 4002 during this
review. Application submission requires the one-time job-board secret in the
server-only `ORBITAHR_PUBLIC_JOBS_APPLY_SECRET` environment variable.
The route audit also removed hardcoded About/Use Cases parent-layout metadata
that overrode CMS tags. About and Use Cases JSON-LD and Pricing Product/Offer
JSON-LD now derive from the exact page snapshot passed to the shared renderer,
so draft previews use draft content and SEO values. The direct-text scan found
no hardcoded visible body copy in active renderers; the semantic field mapping
audit is still open. Authenticated local
preview requests confirmed the draft heading, title, description, and JSON-LD
for all three routes with HTTP 200 and noindex metadata; no content was saved
or published.
An authenticated HTTP preview check now creates a temporary unsaved draft
marker and confirms server rendering with private/noindex metadata. Home,
Pricing, Contact, Demo, Careers, About, and `/products/attendance` all rendered
their preview marker with HTTP 200; Home also confirmed the saved global
navbar/footer snapshot, public API isolation, and unchanged draft version.
Responsive controls and the Blog article modal still need browser review;
save/publish and form-submission flows remain unverified. Full field audits
across all routes are not complete. An earlier seed sync synchronized the Blog page and preserved
62 unchanged or customized pages, and a prior sync updated Pricing. Pricing
calculator plans and display
units/labels, the contact address label, and workflow error messages were moved
to seeded CMS copy. The pricing calculator is restored with CMS-driven plans
and copy; published/admin-preview blog articles read display labels from the
Blog page published/draft content respectively. Generic public rendering omits
CMS-internal `form-copy` sections. A follow-up removed hardcoded copy fallbacks
from Contact, Demo, Careers listing, and Careers application components; form
labels, options, and messages now resolve from seeded CMS fields. The
admin-web TypeScript check passes after this change. Browser verification of
these latest edits remains pending. Read-only local HTTP checks returned 200
for Home, Pricing, Contact, Demo, and Careers; server-rendered CMS headings,
pricing labels, and form copy were present in the returned HTML. This does not
verify interactive preview controls, save/publish, or form submission behavior. The Blog
article draft preview now renders the public navbar/footer and saved theme
draft, with responsive and light/dark controls. Contact, Demo, and Careers
form validation messages now resolve from CMS copy; the latest safe seed sync
updated 3 seed-owned pages and preserved 60 unchanged or customized pages.
Interactive preview controls and form validation behavior still need browser
verification.
**Latest local verification (2026-11-02):** all three local services responded
successfully and ten representative public routes returned HTTP 200. The
published theme API and rendered Home HTML confirmed the teal/navy brand values
and Inter font setting. Theme CSS was corrected so teal remains the primary
action color, navy stays the text/brand accent, the default font stacks are
non-circular, and existing designed pages keep their own heading typography.
Admin-web TypeScript validation and `git diff --check` pass. A fresh authenticated
Home preview still renders an unsaved draft marker with HTTP 200 and noindex;
its API response is private/no-store, the public snapshot stays unchanged, and
the draft version does not increment. Per the user's current scope, Careers
listings, job details, and applications are deferred and excluded from Phase 1
acceptance. The local `404 Workspace not found` response is retained as a
follow-up note, not a blocker. A source-level JSX scan found no literal visible page-copy
nodes in active public renderers; the remaining literals are in not-found
metadata and unreferenced legacy components. The per-field semantic audit,
browser interaction review, and complete workflow verification remain open.

The global Header & footer editor now includes CMS-managed accessibility labels
for desktop/mobile navigation, the home link, footer navigation, social/legal
navigation, and the external-link announcement. Existing settings receive
compatibility defaults at load time without a database migration. Public
navigation suppresses visible default menu content if CMS settings are
unavailable. The save API validates the new fields. Admin-web and tenant-api
TypeScript checks pass. Platform-api typecheck still reports existing Prisma
JSON typing errors in blog, crawler settings, and other CMS handlers; the new
Header & footer validation adds no errors. `git diff --check` passes.
The Home route was restored to its purpose-built design (hero, audience cards,
workflow showcase, integrations, testimonials, FAQ, and closing CTA) after the
generic page renderer had flattened that presentation. Those sections and their
display copy now read from the Home CMS record, and section output follows the
CMS order. The seeded order matches the original design: audiences before the
workflow showcase. The original Home headings use the sans-serif font again, and
the hero eyebrow retains its uppercase treatment. Careers listing and application
employment-type labels and the Careers CTA destination now read from CMS fields.
The latest seed synchronized two seed-owned pages and preserved 61 unchanged or
customized pages. An authenticated temporary Home preview rendered a draft
marker through the restored layout with HTTP 200 and `noindex`; the preview API
returned `no-store, private` and `noindex, nofollow, noarchive`. The Home draft
version remained unchanged and the published content API did not contain the
marker. Chrome review confirmed the restored Home typography and layout.
Admin-web TypeScript validation and `git diff --check` pass. Phase 1 remains
open: semantic field-to-component verification for every in-scope route,
in-scope form runtime verification and save/publish verification are not
complete. Interactive Chrome review on 2026-11-02 confirmed the CMS Pages
workspace loads all 63 grouped records. Home's actual preview rendered its
public navbar, sections, and footer in desktop and mobile modes after the brief
initial load. Blog article preview remains unreviewed. Careers content, jobs,
and applications are deferred per the user's current scope.
See `docs/WEBSITE_CMS_PLAN.md` and
`docs/WEBSITE_CMS_REMAINING_WORK.md` for the detailed progress record.

**Goal:** every agreed public route uses published CMS content for all supported
copy and metadata, and editors can preview the same layout visitors will see.

**Work**

1. Finish field mappings for Home, Platform, Solutions, product details, Pricing,
   About, Resources, Contact, Demo, Legal, and all in-scope forms. Careers is
   deferred until the user requests it.
2. Move remaining hardcoded copy, labels, consent text, validation messages,
   success messages, and section content into validated CMS fields.
3. Keep in-scope dynamic workflows connected: contact/demo submissions and
   product actions continue through their existing services.
4. Make draft previews apply the matching page draft and relevant global draft
   settings. Keep preview access short-lived, private, uncached, and noindex.
5. Add explicit preview states for desktop, tablet, and mobile widths.
6. Remove page-specific seed/import fallbacks from runtime rendering once the
   corresponding CMS content is present and verified.

**Acceptance criteria**

- Editors can identify and change every agreed content field without changing
  code.
- Each preview matches the public route layout and reflects the intended draft
  page, header/footer, and theme state.
- The Blog article draft preview uses the public navbar, footer, draft article,
  and saved CMS theme; desktop/tablet/mobile and light/dark controls are
  available. Verify it interactively before sign-off.
- Existing forms, applications, links, and product actions still work.
- Public pages read the published snapshot; drafts do not leak into public APIs,
  metadata, or generated SEO outputs.

### Phase 2 — Expand the visual editor and reusable content

**Goal:** make page composition substantially WordPress-like while retaining a
safe set of supported components.

**Work**

1. Define versioned JSON schemas and validation rules for each approved block.
2. Expand the block library based on the route inventory. Candidate blocks:
   split/centered hero, feature grid, logo cloud, testimonial, statistics,
   comparison table, FAQ, CTA, media gallery, embed, and form intro.
3. Add a block inserter with search, duplicate, hide/show, remove, and drag/drop
   reorder controls. Provide keyboard alternatives for drag/drop.
4. Add reusable blocks and page templates. Define how edits to reusable blocks
   affect pages that use them and show that impact before publishing.
5. Add a visual rich-text editor for blog and long-form content with a
   constrained document model, safe links/media, and server-side sanitization.
6. Keep custom HTML/CSS/script blocks out of scope unless a separate security
   review and permission model explicitly approves them.

**Acceptance criteria**

- Editors can compose a supported page from blocks, reorder with pointer or
  keyboard, duplicate, hide, and remove blocks.
- Every block renders accessibly and responsively on public pages and previews.
- Rich text is sanitized consistently in preview and published output.
- Template and block schema changes preserve or migrate existing revisions.

### Phase 3 — Publishing governance and operational reliability

**Goal:** control who can edit/publish and ensure publication, redirects, and
cache delivery can be tracked and recovered.

**Work**

1. Add CMS roles: Owner, Editor, and Publisher. Define route/settings scope and
   actions each role can perform. Preserve platform authentication as the login
   provider.
2. Add editorial review states and change notes. Keep published content live
   while edits are in review.
3. Add immutable activity events for draft changes, review decisions,
   publication, restoration, scheduling, redirects, and settings changes.
4. Add scheduled publication with durable jobs, UTC storage, displayed
   administrator timezone, retries, idempotency, and visible failed-job state.
5. Add redirects with status code, source/target validation, conflict checks,
   loop detection, and route history. Slug changes should offer a redirect.
6. Add a transactional publication outbox for cache invalidation and generated
   output updates. Publication success and delivery success must be visible as
   separate states.
7. Define archive/unpublish behavior per content type: redirect, 404, or 410.

**Acceptance criteria**

- Unauthorized draft, publish, restore, schedule, and settings operations are
  rejected by the API.
- Publishing is atomic and retry-safe; public readers see one published
  version, never a mixture of revisions.
- Scheduled items publish once across worker restarts and show failures with a
  retry path.
- Redirects cannot loop, shadow reserved paths, or conflict with published
  routes.
- Audit history identifies the actor, action, target, version, and time.
- Cache failures do not silently lose a publication or imply that delivery is
  complete.

### Phase 4 — Complete SEO and discovery management

**Goal:** derive public SEO outputs from published CMS state and expose the
agreed controls and health information in the admin.

**Work**

1. Add a Global head settings screen under Search & crawlers / site settings.
   Let authorized editors add, edit, reorder, enable, and disable multiple
   global meta tags and approved scripts, including analytics and Google Tag
   Manager IDs/snippets. Support the standard GTM head script and its required
   body fallback where applicable. Define how page-level metadata overrides
   global defaults.
2. Preview and publish head-setting changes through the normal draft/review
   workflow. Validate tag names, attribute values, URLs, and supported script
   formats; restrict script publishing to authorized roles, record changes in
   the activity history, and make enabled scripts apply consistently across
   public routes.
3. Make the published page/article inventory the sole sitemap source of truth;
   remove the code-defined route fallback after staged validation. Generate the
   sitemap automatically from eligible published pages and blog posts.
4. Add a Sitemap screen under Search & crawlers so editors can inspect the
   generated URL list and XML, check each URL's canonical/index status and
   last-modified date, and see validation or delivery errors. Provide links to
   edit the corresponding page/post SEO fields. Sitemap membership is updated
   through content publication state, canonical URL, noindex, and sitemap
   inclusion settings; editors do not hand-edit XML.
5. Regenerate and revalidate automatically when content is published,
   unpublished, archived, or its slug, canonical URL, indexability, or sitemap
   inclusion changes. Connect regeneration to the publication outbox/cache
   delivery flow and show its latest generation and delivery status.
6. Add sitemap inclusion controls, canonical checks, last-modified dates,
   custom-page behavior, and any required splitting/index behavior.
7. Implement the approved outputs: sitemap, `robots.txt`, and `llms.txt`.
   Defer `llms-full.txt`, RSS, verification files, site manifest, favicon/icons,
   and default social image unless they are separately approved.
8. Add validation and previews for enabled outputs, including URL conflicts,
   syntax, canonical host, noindex state, and crawler-rule conflicts.
9. Keep robots crawling rules separate from page indexing controls. Explain
   effects of blocking a route or required rendering assets.
10. Add a health view with response status, content type, latest generation time,
   and delivery errors for each enabled output.

**Acceptance criteria**

- Authorized editors can manage multiple global meta tags and supported
  site-wide scripts, preview them, and publish them across public routes.
- Global metadata supplies defaults while page-specific metadata takes
  precedence. Google Tag Manager configuration includes the required supported
  placements and is auditable and permission-controlled.
- Sitemap is generated automatically from the CMS published inventory, contains
  only eligible canonical pages and articles, and uses their published update
  dates.
- Editors can inspect generated sitemap URLs/XML and their SEO status in the
  CMS, follow an entry to its page/post SEO settings, and see generation or
  delivery errors. Content and SEO changes refresh the sitemap automatically.
- Drafts, previews, noindex content, admin routes, and private content are
  excluded from generated discovery output.
- Each enabled output is available unauthenticated with correct content type,
  caching, and valid syntax.
- The panel clearly labels optional/proposed conventions such as `llms.txt`;
  it does not imply they are mandatory for search ranking.

### Phase 5 — Move website media to object storage

**Goal:** store website media outside PostgreSQL without breaking published
pages or previews.

**Work**

1. Select/configure a website-specific object storage bucket and environment
  credentials. Keep website assets separate from tenant HR uploads.
2. Add upload validation, metadata, stable public URLs, alt text, and access
  rules. Keep private draft assets inaccessible from public URLs until publish
  where required.
3. Migrate existing media bytes idempotently; verify checksums, dimensions,
  references, and deletion behavior.
4. Retain compatible URLs or provide redirects while page/blog references are
  updated.
5. Add storage failure, orphan, and usage diagnostics.

**Acceptance criteria**

- Existing published media resolves during and after migration.
- A failed migration can be resumed without duplicate assets or broken links.
- Deletion is blocked while referenced; public and private access rules are
  enforced.
- PostgreSQL no longer stores new image bytes after cutover.

### Phase 6 — Theme coverage and final rollout

**Goal:** complete shared design-token coverage and cut over safely.

**Work**

1. Audit all public shared components against theme color, typography, spacing,
   and sizing tokens; connect remaining components or document intentional
   exceptions.
2. Add full-page light/dark preview and responsive checks for representative
   routes.
3. Compare CMS-rendered pages against the approved current-site baseline.
4. Use staged route rollout, monitor API/public rendering/cache errors, and
   document rollback and editorial recovery.

**Acceptance criteria**

- All agreed shared styles respond to the published global theme, including
  light and dark settings.
- Every migrated route passes content, metadata, functionality, accessibility,
  and responsive review.
- Rollback restores the previous published snapshot without losing drafts or
  media references.
- Editorial runbooks cover importing, editing, previewing, publishing,
  scheduling, restoring, and recovering from delivery failures.

## 5. Cross-phase engineering requirements

- At every phase closeout, update all CMS planning/status documentation with
  implemented work, verification results, remaining work, and any roadmap
  changes. Do this before starting the next phase so review is based on the
  current implementation.
- Use optimistic version checks for concurrent edits and return actionable
  conflicts instead of overwriting newer work.
- Validate all structured content server-side. Validate URLs, media, rich text,
  section type, and schema version at write and publication boundaries.
- Treat site-wide scripts as executable code: allow only documented script
  formats and placements, permission-gate publication, audit changes, and apply
  the same safe preview/publish behavior used for other global settings.
- Keep public APIs published-only. Apply consistent cache headers and explicit
  noindex/no-store behavior to private previews.
- Version schemas and provide migrations for persisted content. Migrations and
  seeds must preserve customized content and must not reset platform admin
  credentials.
- Provide keyboard operation, visible focus, accessible labels, mobile layouts,
  and clear save/publish/retry feedback in every editor.
- Keep public form submissions, job listings, tenant services, and existing
  product workflows connected during content migration.

## 6. Dependencies and gates

```text
Baseline/field inventory
        ↓
Complete route coverage + preview fidelity
        ↓
Versioned block schemas → visual editor + rich text
        ↓
Roles/audit → review and scheduling
        ↓
Redirects + publication outbox/cache delivery
        ↓
SEO outputs and health checks

Object storage migration can proceed after media reference inventory and
stable-URL rules are agreed. Theme audit can proceed alongside route coverage.
```

Before implementation starts, ask the user to confirm team capacity for the
foundation/content phase and the editor/publishing phases, the required SEO
outputs, and whether commercial pricing is in scope. Do not couple commercial
pricing to website pricing already managed by the CMS.

## 7. Rollout and data safety

1. Back up the master database and media before schema/data migrations.
2. Run migrations in development first; run idempotent seed/import in a mode
   that preserves customized pages and existing administrator credentials.
3. Generate a route/content diff for review before publishing imported updates.
4. Enable CMS rendering by route group; verify current published output before
   switching each route.
5. Monitor public API, render, cache delivery, and media errors after each
   rollout step.
6. Keep rollback to the previous published snapshot and renderer available
   until route coverage and editorial recovery are accepted.

## 8. Review and approval points

Review this roadmap in order:

1. Confirm or correct the current baseline in
   `docs/WEBSITE_CMS_REMAINING_WORK.md`.
2. Confirm route and form coverage before implementation begins.
3. Confirm whether the proposed visual editor capabilities match the expected
   WordPress-like experience.
4. Confirm the SEO outputs that are actually required.
5. Confirm commercial pricing remains separate or approve a separate design
   phase for it.
6. Confirm capacity and assign delivery owners before dates are added.

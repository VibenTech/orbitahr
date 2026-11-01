# OrbitaHR website CMS: partial and pending work

Status recorded: 2026-11-02

This document lists only work that is partly implemented or not implemented.
It is intended for review before these items are prioritized or started.
After each implementation phase, update this list and the other CMS planning
documents to reflect delivered work, verification results, and remaining gaps.

## Partially implemented

### Page content coverage

- Complete the field-to-component audit for every route. The route renderer,
  current CMS field, source, preview, and publish map is already recorded in
  `docs/WEBSITE_CMS_ROUTE_INVENTORY.md`; the remaining audit is to identify
  visitor-facing text still embedded in page components and add its CMS fields.
- Move remaining static sections, detailed product copy, and form text into the
  CMS, including field labels, consent copy, and success messages.
- Contact, demo, and careers now server-render CMS page content. CMS fields
  cover their primary form labels, choices, and displayed states. Contact and
  demo retain their existing submission APIs; Careers jobs and applications
  remain in the job workflow. Its public jobs proxy and tenant API route are now
  connected, with current-schema listing and application handling; both
  services pass TypeScript validation. Runtime verification is pending because
  tenant-api was not running on port 4002. Website applications require the
  server-only `ORBITAHR_PUBLIC_JOBS_APPLY_SECRET` value. Pricing plan values and
  calculator labels are
  also CMS-managed and the calculator renders from the page's current published
  or preview data. Blog article navigation/category/author labels now read from
  Blog page CMS data in public articles and admin draft previews. Contact,
  Demo, Careers listing, and Careers application components no longer use
  hardcoded UI-copy fallbacks; their labels, choices, and messages resolve from
  seeded CMS fields, including required-field and invalid-email validation
  copy. Audit these routes for any remaining hardcoded
  visitor-facing copy and verify submissions and job states end to end. About
  and Use Cases no longer have hardcoded parent-layout SEO metadata. About and
  Use Cases JSON-LD and Pricing Product/Offer JSON-LD now derive from the page
  snapshot passed to the renderer, so previews reflect draft content. The
  authenticated local preview rendered temporary draft heading/title/description
  and JSON-LD for About, Use Cases, and Pricing with HTTP 200 and noindex; no
  page was saved or published. The all-route static-copy audit and remaining
  field mappings are still pending.
  The latest UI-copy fallback removal still needs browser review; field coverage
  for remaining dedicated page components is not complete.

- Shared Header & footer accessibility labels are now editable in CMS settings
  and passed to the public components. This covers desktop/mobile navigation,
  brand-home link, footer/social/legal navigation labels, and external-social
  link announcements. Existing settings are normalized with compatibility
  defaults. Interactive save/publish and screen-reader review are still pending.
  Admin-web and tenant-api TypeScript checks pass; platform-api still has
  existing Prisma JSON typing errors elsewhere in its CMS handlers.

- Home's original purpose-built visual layout has been restored and connected to
  its CMS record for hero, workflow showcase, audiences, integrations,
  testimonials, FAQ, CTA, and interface copy. An authenticated temporary draft
  preview passed the SSR isolation check (HTTP 200, noindex, private/no-store
  API response, unchanged draft version, and no published API leak). Interactive
  browser review is still pending because the browser access host is unavailable.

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
  pending because the browser-control host is unavailable. Theme preview
  remains token/sample UI rather than a full public page.

### Rich text and editorial taxonomy

- Blog body editing uses Markdown with a small formatting toolbar. Replace or
  augment it with a visual rich-text editor for blog and long-form page content.
- Categories and tags are text fields on posts; they are not managed as
  reusable taxonomies with their own admin screens or public archive controls.

### Theme coverage

- Global theme controls exist, but not every public component consumes every
  configured token. Audit component coverage and connect the remaining shared
  styles.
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
  their CMS copy visible. The Careers jobs endpoint is now connected in source
  through the admin proxy and tenant public-jobs route; runtime integration and
  application submission still need verification. Findings are recorded in the
  route inventory.
  Verify editor save/publish paths and confirm team capacity/owners before
  signing off Phase 0.

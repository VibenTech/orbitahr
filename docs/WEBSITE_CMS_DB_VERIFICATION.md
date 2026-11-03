# CMS content import and publication — 2026-11-03

## Outcome

Completed the user-authorized import/publication for all 61 affected pages.
4,697 missing original-layout field instances were stored in each page's draft
and published snapshot. All 62 active routes now pass the persisted-field audit:
zero missing draft fields, zero missing published fields, zero unpublished pages.
Home and the excluded Careers database record were left unchanged.

## Data protection and history

- Full pre-import CMS page records and their revisions were saved locally at
  `/Users/lg96/Documents/GitHub/orbitahr/.local/cms-backups/before-original-content-2026-11-02T19-05-02-152Z.json` (ignored by Git, mode 0600; backup directory mode 0700).
- The backup SHA-256 checksum was verified after publication.
- Import/publication used a single serializable transaction with optimistic
  version/updated-at checks. The preflight refused unpublished edits or unequal
  draft/published snapshots, avoiding accidental publication of unrelated edits.
- 61 new CMS revisions were created, each recording the import/publication.
  All 139 prior active-page revisions remain unchanged. Existing title, route,
  template, SEO, pricing, hero values, and content items were preserved.
- The actor is recorded as a local migration (null administrator ID), without
  impersonating an administrator. Existing revisions remain restore points.
- Re-running the applied import returned a no-op: zero pages/fields changed.

## Public rendering verification

Published database snapshots were rendered before and after the operation for
all 62 active website routes. After removing runtime original-copy text and
product-copy fallbacks, the rendered HTML hashes matched for every route.
The comparison retained text, links, images, classes, styles, and structured
data; only React-generated IDs were normalized. Existing UI/UX and content
therefore remained unchanged in these server-render checks.

Original-copy bootstrap values now belong only to the seed/editor/import path.
The public `originalText` reader reads the supplied CMS snapshot and returns an
empty value for a missing field; it does not substitute bootstrap text. Product
copy likewise reads stored fields. Contact error text and flat-fee billing-unit
text no longer use literal compatibility fallback copy.

This completes content persistence/import verification, not the separate
interactive browser, form delivery, or authenticated editor workflow review.
Those remain the next work items.

## Repeatable checks

- `bun run cms:audit-content`: read-only persisted draft/publication audit.
- `bun run cms:import-original-content`: read-only import plan.
- `bun run cms:import-original-content -- --apply`: explicit local import and
  publication with backup, revision creation, and conflict detection. Already
  imported records are skipped; the current database needs no changes.
- `bun test apps/admin-web/tests/original-layout.test.tsx`: rendering, content,
  preservation, and fallback regression coverage.

## Previous verification

Before import, the local database contained 63 pages (62 active website routes),
139 active-page revisions, published header/footer/theme settings, and 11
completed migration records with no unfinished migrations. The earlier
61-page/4,697-field missing-content finding is resolved by this operation.


## Local governance rollout — 2026-11-03

Both governance/private-media migrations are now applied to the main local
master database as well as QA. A fresh protected SQL backup was taken at
`.local/cms-qa/master-before-final-rollout.sql`; SHA-256:
`c295c439b408e7470ed057a6290756a5cbcf5a98fdd13f4d6077717d2e1cd1ca`.
Page/article/global-setting and revision snapshots were unchanged by migration.
Two existing local administrators retained Owner permission.

Subsequently repaired five exact imported apostrophe defaults on Pricing and
Use cases using `scripts/repair-cms-encoded-defaults.ts --apply`. The protected
backup is `.local/cms-backups/before-encoded-copy-1793648748032.json`; two new
revisions, audit events and cache deliveries preserve the repair history. No
customized copy was changed. A repeat run returned no-op.

See [current acceptance evidence](WEBSITE_CMS_ACCEPTANCE.md) for verified
workflows, browser coverage, HTTP sweep and automatic delivery. Historical
statements above that call those checks pending are superseded by that report.

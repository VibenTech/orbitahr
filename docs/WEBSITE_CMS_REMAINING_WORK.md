# Website CMS status and remaining scope

Updated: 2026-11-03. Visual reference: `origin/main` at `0c55b34`.

## Requested completion work

The six requested local completion items are implemented and verified. Evidence,
coverage boundaries and commands are in [CMS acceptance](WEBSITE_CMS_ACCEPTANCE.md).

1. Content workflows: pages, blog, shared header/footer, metadata and media have
   draft/published separation, revisions and restore. New media stays private
   until referenced by a publication. Preview grants expire and expose only
   referenced media. Existing media remains public across the migration.
2. Failure recovery: reviewed schedules, revoked access, stale versions,
   publication retries, cache failure/retry, last-Owner protection, immutable
   activity and redirect validation have integration coverage.
3. Browser QA: existing Chrome window, responsive comparisons with main,
   actual-page editor preview/publish/restore, Blog mobile/dark preview, shared
   navigation, media previews, pricing and synthetic Contact/Demo submissions.
4. Local rollout: both new migrations applied with a protected SQL backup;
   content/revisions unchanged by migration; automatic cache delivery verified.
5. Documentation: this file replaces the older contradictory pending lists.
6. Review/commit: implementation and regression checks are included with the
   completion change. Local credentials, database dumps and browser captures
   stay gitignored.

Content persistence is complete: 4,697 missing field instances imported across
61 pages; 62 active pages now have zero missing draft/published fields and zero
unpublished pages. Public copy readers do not substitute bootstrap defaults.
Five untouched imported apostrophe defaults were subsequently corrected on two
pages with a separate backup, new revisions and cache deliveries; customized
content was preserved.

## Future work outside this completion

These areas were rechecked on 2026-11-03. See the
[detailed enhancement audit](WEBSITE_CMS_ENHANCEMENT_AUDIT.md) for source evidence,
installed browser/device availability, existing foundations and specific gaps.

- Production deployment and environment-specific operational acceptance.
- Safari/Firefox/device-lab coverage and an automated pixel-diff matrix across
  every route. Current browser evidence is representative Chrome review;
  structural/content tests cover all fixed template types.
- Existing CMS uploads now use private MinIO objects when configured; the current
  database-byte assets can be moved with `bun run cms:migrate-media-minio -- --apply`.
  Folders, image transformations and a richer media reference report remain open.
- Visual rich text, taxonomy, reusable templates/blocks and advanced composition
  for custom pages. Existing website composition must remain code-owned.
- Global head/script management, a sitemap inspection screen, removal of the
  remaining code route inventory from sitemap generation, and optional RSS,
  manifest/icon/social-image management. Current sitemap/robots/llms outputs
  remain available; these broader tools were not part of the six completion items.
- Named team owners, capacity and delivery dates for those future phases.

Tenant commercial pricing, billing and recruitment workflows remain separate.
Careers stays removed from the website; its legacy database row is preserved.
Legacy theme records remain versioned, but cannot override the existing public
website's code-owned styling, typography, animations or interactions.

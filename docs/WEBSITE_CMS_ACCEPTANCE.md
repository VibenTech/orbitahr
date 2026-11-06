# Website CMS local acceptance — 2026-11-03

The six requested completion items were exercised locally on `feat/cms`. This
is not a production deployment or an exhaustive cross-browser certification.
Existing public design follows fetched `origin/main` commit `0c55b34`.

## Automated checks

- 50 layout/content regression tests, 612 assertions: fixed template structure,
  code-owned styles/artwork/theme behavior, registered CMS text and destinations,
  no public bootstrap-copy fallback, pricing, semantic dirty-state comparison,
  and exposure of hero fields actually consumed by fixed templates.
- 18 isolated integration tests, 131 assertions: real API and PostgreSQL;
  pages/blog/global settings save, preview, publish and restore; published SEO
  isolation; authenticated media previews; unrelated/expired grants rejected;
  private uploads activated on publication; referenced media deletion blocked;
  Editor/Publisher/Owner rules; reviewed schedules; revoked access and retry;
  stale schedule cancellation; once-only scheduled publication; immutable audit;
  last-Owner protection; redirect validation and actual HTTP redirect delivery;
  revalidation authentication; cache failure, visible terminal error and retry.
- Postman direct-request assertion: anonymous CMS access returns 401.
- TypeScript: admin-web and platform-api passed. `git diff --check` passed.
- Main local runtime: 62 active published pages plus two image logos and
  sitemap.xml/robots.txt/llms.txt returned HTTP 200 (67 requests, zero failures).
- Main automatic worker delivered a verification outbox event on attempt one.

The integration suite intentionally uses `.local/cms-qa/database-url` and refuses
non-QA database names. Its credentials and session data are gitignored. Run
`bun run test:platform-api:integration` (or `bun run test:integration`): the
runner applies migrations to the isolated QA database, starts the API and web
servers, runs the suite, and stops the servers. It requires the copied local QA
database and generated session to exist. The runner refuses to use the default
database or take over ports 4101 and 3313. The suite advances the real worker
directly so failure/recovery checks remain deterministic.

## Chrome review

Used the user's existing Chrome test window. Latest main was served separately
on port 3314. Desktop, 768px tablet and 390px mobile views were inspected;
responsive shared styles and branding are also guarded against main snapshots.
Local QA and main use different JWT secrets; use 127.0.0.1 for the main browser
comparison to avoid sharing the localhost QA login cookie across ports.
This is representative visual review, not a pixel-diff scan of every route.

- Home: approved image logo, colors and typography; activity pause/play;
  dropdown navigation, Escape dismissal, mobile menu; integration carousel.
- Pricing: latest-main segmented toggle fixes retained; annual/monthly prices
  and team-size totals checked. Existing slider and seat-limit behavior checked.
- About: actual bound headline edited and saved through the CMS; draft rendered
  at desktop/tablet/mobile widths. Public HTTP content excluded the marker
  before Publish and included it afterward. Restoring revision 3 made draft 6
  while published version 5 stayed live. The restored original was republished
  in QA afterward; main content was not used for destructive workflow testing.
- Blog: preview rendered shared public components. A discovered container-only
  responsive/dark-mode bug was fixed using an iframe and React portal, retaining
  original website CSS. Mobile menu, footer layout and navy dark mode verified.
- Header/footer: shared-component preview inspected. Media library authenticated
  thumbnail/alt-text preview inspected. Their write/restore/publish behavior is
  exercised by the isolated integration suite.
- Contact and Demo: synthetic browser submissions showed “Message sent!” and
  “You're booked!”. QA Demo row and confirmation MailLog records were verified.
  Nodemailer's local stream transport captured mail; no external email was sent.
- The tenant showcase was started locally on port 3000 for the existing Home
  iframe. It is a separate application, not a redesigned CMS component.

Screenshots and raw local reports are under `.local/cms-qa/`; they are excluded
from Git. API browser evidence verified draft v5/live v3, then published v5,
then restored draft v6/live v5. Automated tests retain the repeatable guarantees.

## Rollout and preservation

Applied locally:

- `20261103010000_cms_publishing_governance`
- `20261103020000_cms_private_draft_media`

A fresh SQL backup preceded migration. The complete page/article/global-setting
and page-revision snapshot hash was identical before and after migration:
`7a456713236e077ff52e907f4b54499315eab187ab543601de5e0409e7e36984`.
Existing administrators retained Owner access. Previously public media remained
public; only new uploads start private.

Content persistence audit: 62 active pages, zero missing draft fields, zero
missing published fields, zero unpublished pages. The earlier 61-page/4,697-field
import and its backup/revisions are documented in the DB verification report.

Separately corrected five exact untouched `&apos;` defaults on Pricing and
Use cases, with a new protected JSON backup, two new revisions, immutable events
and outbox deliveries. Custom text was not replaced. Repair rerun was a no-op.
This is a disclosed content correction after the unchanged migration snapshot.

Root .env now contains a matching server-only revalidation secret and local URL.
`bun run dev:cms` loads root configuration and starts API/worker on 4001 and web
on 3003. This avoids forwarding Bun's env-file argument into Next's Node workers.
Neither local configuration nor backups/session secrets are committed.

## Remaining limits

Production deployment, real SMTP delivery, other browsers/devices and automated
visual differences across every route are not established by these local checks.
Optional future CMS features remain listed in WEBSITE_CMS_REMAINING_WORK.md.
Xcode-related files were not removed or cleaned.

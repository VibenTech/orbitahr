# Website CMS implementation roadmap

Updated: 2026-11-03. This replaces the earlier mixed historical status notes.
Detailed historical requirements are retained in
[the archived roadmap](archive/WEBSITE_CMS_PRE_GOVERNANCE_ROADMAP.md).

## Completed local scope

| Work | Current state |
| --- | --- |
| Store existing website content | 61-page import complete; all 62 active pages audited with zero missing fields |
| Preserve approved website | Latest main `0c55b34` branding and pricing fixes; composition and styling remain code-owned |
| Content workflow | Draft/save/private preview/publish/revision restore implemented and tested |
| Publishing controls | Database-backed roles, exact-version review, scheduling, immutable activity and redirects |
| Publishing reliability | Transactional outbox, authenticated revalidation, bounded retry and visible failures |
| Private media | New uploads private; authenticated preview; activation on publication; usage/revision deletion protection |
| Browser QA | Chrome desktop/tablet/mobile sample review, content workflow, forms, navigation and pricing |
| Local rollout | Both migrations applied; protected backup; preserved content; cache delivery verified |
| Documentation/review | Current status and acceptance evidence consolidated; completion change reviewed for commit |

See [acceptance evidence](WEBSITE_CMS_ACCEPTANCE.md) for exact checks and limits.
The local site is `http://localhost:3003`; start it with `bun run dev:cms`.

## Ownership rules

Code controls existing layouts, colors, logo assets, typography, responsive rules,
animations and interactions. CMS controls text, destinations, supported media,
SEO and marketing pricing. No CMS setting may replace the approved design.
The reference is latest main (`0c55b34` verified here), not the older purple
`afb1cd2` branding. Xcode-related files are protected from removal.

## Future phases

1. Production deployment and operational checks using the same migrations and
   matching server-side revalidation secret; verify environment URLs and backups.
2. Rich text and reusable content tooling for custom pages, without making the
   existing website design editable.
3. Expanded head/SEO/discovery tooling and sitemap inspection/inventory cleanup.
4. Object storage with stable URLs, reference safety and a reversible migration.
5. Broader cross-browser/device and automated visual-difference coverage.

Future phases need explicit scope, named owners and capacity before dates are
assigned. Tenant pricing/entitlements and tenant HR data remain separate.

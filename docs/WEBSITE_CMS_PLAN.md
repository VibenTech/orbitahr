# Website CMS implementation status

Updated: 2026-11-03.

The requested content persistence, publishing workflow, governance and local
rollout work is implemented. See the current sources of truth:

- [Roadmap](WEBSITE_CMS_IMPLEMENTATION_ROADMAP.md): completed scope and future phases.
- [Acceptance evidence](WEBSITE_CMS_ACCEPTANCE.md): tests, browser review and rollout checks.
- [Remaining scope](WEBSITE_CMS_REMAINING_WORK.md): production/cross-browser and optional future features.
- [Publishing contract](CMS_PUBLISHING_CONTRACT.md): roles, approvals, scheduling and delivery.
- [Database verification](WEBSITE_CMS_DB_VERIFICATION.md): content import and backup history.
- [Route inventory](WEBSITE_CMS_ROUTE_INVENTORY.md): route/rendering/content ownership map.

Existing website design follows main `0c55b34`; CMS edits content only. Previous
claims that publishing governance was entirely pending, or that stored content
still depended on compatibility defaults, are superseded. This is a verified
local rollout; production deployment is a separate action.

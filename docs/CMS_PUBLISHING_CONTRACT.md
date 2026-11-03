# CMS publishing contract

Existing public page design stays code-owned. All governance endpoints require an
active platform login; CMS role is read from the database on every request.

- OWNER: edit, review, publish, schedule, redirect, retry delivery, manage CMS roles.
- EDITOR: read, edit drafts, preview, submit review. Cannot publish or approve.
- PUBLISHER: read, preview, approve/reject, publish/schedule approved versions,
  manage redirects and retry delivery; cannot change content or roles.
- Existing platform administrators retain OWNER on migration; new admins default
  to EDITOR. Role removal/deactivation takes effect without reissuing JWTs.

Targets are `page:<slug>`, `blog:<id>`, `site-chrome:global`, `theme:global`.
A review binds a target and draft version. Saving/restoring invalidates approval.
Owners can publish directly; publishers require approval of the exact version.
Scheduled jobs require approved versions even for owners, store UTC, and cancel
on draft-version changes; execution fails safely if publishing access is revoked. A worker executes each job
once under a database lock; failed jobs have visible errors and explicit retry.

`GET /api/platform/cms/governance`: permissions, targets, reviews, jobs, delivery,
redirects, activity. `POST /governance/review`: target, version, decision
(`submit`, `approve`, `reject`), note. `POST /governance/schedule`: target,
version, ISO-8601 instant with offset. `POST /governance/jobs/:id/retry` and
`POST /governance/jobs/:id/cancel`. `PUT /governance/roles/:adminId`: role.
`POST /governance/redirects`: source, destination, statusCode (301/302/307/308).
`DELETE /governance/redirects/:id`. `POST /governance/deliveries/:id/retry`.

Publication and an immutable activity event plus durable cache delivery outbox
are committed atomically. Delivery is a separate state with attempts, retry time,
and errors. Public reads are published-only and uncached while private previews
are no-store/noindex. Site revalidation authenticates with a separate server
secret; no secret is sent to a browser. Missing delivery configuration is a
visible failure, not a successful delivery. Multiple workers use database locks.

Redirect sources cannot shadow a managed route or reserved path, loop, include a
query/fragment, point outside the site, or use encoded path separators. Public
redirect resolution uses uncached published configuration; private preview routes
are excluded.

Verification uses an isolated local database copied from the current CMS and
synthetic admins/content. Existing published content is never used for destructive
workflow tests. Mail submission checks must use a local capture transport.


New media uploads are stored as private MinIO objects when MinIO is configured;
without MinIO, local development retains the database-byte fallback. Media
metadata and publication state remain in the master database. The public media
URL and authenticated editor preview URL do not change. Editors can fetch bytes
through the authenticated media-file endpoint. Page preview capabilities expire and can read only media
referenced by that snapshot. Publishing activates referenced media atomically.
Images public before the migration remain available. Removal checks drafts,
publications and revisions, preventing restore points from losing their assets.
Existing database-backed CMS objects can be moved with
`bun run cms:migrate-media-minio -- --apply`; run the dry-run form first and
back up the master database before applying.

Run `bun run dev:cms` to load root .env once and start the local API/worker and
website with matching cache credentials. Do not pass Bun's --env-file flag to
Next directly: it can reach Node workers through NODE_OPTIONS and break builds.
The configured revalidation URL must point to this website's
`/api/cms-revalidate`; the same random secret is server-side in both processes.

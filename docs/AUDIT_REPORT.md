# Tenant Web + Tenant API Audit Report

**Date:** 2026-07-15
**Scope:** `apps/tenant-web` (34 pages, 34 feature modules) and `services/tenant-api` (77 route files, 60 controllers, 76 services), plus `packages/prisma-tenant` (128 models) and `packages/shared-types`.
**Method:** Six parallel read-only audits (routing/UI, mock data & integration mapping, API correctness, RBAC, CRUD/forms/tables/files, security/performance/dead-code/DB). Every Critical and High finding below was independently re-verified against source before inclusion.

---

## Remediation status (updated 2026-07-15)

**7 of 8 Critical issues are fixed** (code-level), typecheck-clean, and covered by regression tests where testable. C-6 (mount-or-delete the public careers API) is intentionally **held** at the user's request — the code stays in place for a future effort on that module. High/Medium/Low remain open.

| ID | Status | Notes |
|---|---|---|
| C-1 scope IDOR | ✅ Fixed | Scope moved into `where.AND` (unoverwritable); `getById` now enforces team/department too. New test `rowScopeIdor.test.ts` (fails on old code, passes on new). |
| C-2 projects/tasks/spaces leak | ✅ Fixed | `workspaceId` added to every query; also fixed an unguarded project-member remove. New test `workspaceLeak.test.ts`. |
| C-3 announcements/onboarding/offboarding leak | ✅ Fixed | `workspaceId` threaded through all three services incl. the mass-delete `bulk()`; notify-everyone now workspace-scoped. |
| C-5 ungated communication | ✅ Fixed | Group update/delete now workspace-scoped (they had a `communication:edit` membership-bypass); alerts queries scoped. |
| C-7 privilege escalation | ✅ Fixed | Role create/update enforce a permission ceiling (can't grant what you don't hold); editing the Super Admin role is super-admin-only. |
| C-8 device auth | ✅ Fixed | Fail-closed on empty `commKeyHash`; `CommKey` redacted from logs. **Operational note below.** |
| C-4 `Message` lacks `workspaceId` | ✅ Fixed | Migration `20260715045007_add_workspace_id_to_message` adds the required column (with a backfill: group messages ← group's workspace, DMs ← sender's membership); `sendMessage` sets it and all chat reads/deletes filter on it. New test `messageWorkspaceIsolation.test.ts`. |
| C-6 public careers API unmounted | ⏸️ Held by request | Code left in place, untouched, for a future dedicated effort on this module. Deliberately NOT mounted or deleted. |

**C-8 operational note:** devices enrolled with *no* CommKey (allowed today via `resolveCommKeyHash`) will stop authenticating until an admin sets a key. This is the intended security posture, but check for keyless devices before deploying.

---

## Executive Summary

| Severity | Count | Status |
|---|---|---|
| **Critical** | 8 | 7 fixed, 1 held by request (C-6) |
| **High** | 14 | 13 fixed, 1 accepted (H-7) |
| **Medium** | 21 | actionable ones fixed; rest are feature-scale/dead-code (see below) |
| **Low** | 12 | contained items fixed (2026-07-15); rest are feature-scale/policy (see below) |

### Medium remediation (updated 2026-07-15)

**Fixed:**
- **RBAC gate mismatches** — DELETE + bulk on `jobApplications`/`leave-balances`/`schedule-assignments`/`succession-candidates`/`tax-schemes`/`salary-structures` moved from `:edit` to `:delete` (aligns with employees/payroll — deletion is Super-Admin-or-explicit-grant, not something every `:edit` holder can do); `GET /api/team/members` moved from `settings:view` to `team:view` (so People Managers can see the roster). *1:1 writes left on `:view` deliberately — the service is self-scoped and requiring `:edit` would break the People-Manager workflow.*
- **404/409 status codes** — new `sendCrudError` helper infers not-found → 404, unique/conflict → 409, honors explicit `statusCode`, else 400. Applied across all 43 CRUD controllers that used to map everything to 400. New test `crudErrorStatus.test.ts`.
- **N+1 queries** — iclock ingest now batches the per-punch dedup + PIN→employee lookups (was ~2 queries/punch, i.e. 1000+ per 500-row buffer) and hoists the attendance-policy read; `countryComplianceService` preset/requirement seeding uses `createMany`. iclock tests updated + green.
- **Internal error leak** — `PUT /api/tenant/settings` no longer returns the raw error message to the client.

**Deliberately not fixed (with reasons):**
- *Field-level permissions* — ✅ **FIXED (2026-07-15).** Read-side field filtering now enforced on all ~26 CRUD modules (was 5). Each module maps its Role-Builder catalog fields to response wire keys and applies `filterFields` on list/getById, so an admin's field exclusions (e.g. `leave.reason`, `expense.amount`, `job.salaryMin/Max`, `performance.score`) actually strip those keys from the API. The 4 aggregate/read-only modules (analytics, org-chart, audit-logs, dashboard) are excluded by design. Verified: every `sensitive` field maps to a real wire key and is kept out of ALWAYS_KEEP; `leaveFieldPolicy.test.ts` proves exclude/include/super-admin behavior. Write-side field guards remain on the original modules only (read exposure was the risk; write-side over-restriction can break creates).
- *Scope-drift in the RBAC UI* — ✅ **FIXED (2026-07-15).** `department` is now a first-class, pickable scope end-to-end: the Role Builder scope selector, legend, and effective-matrix all render it (violet), the shared `RbacScope` type + `SCOPE_RANK` include it, and the admin round-trip (`SCOPE_TO_DB`/`SCOPE_FROM_DB` + `validatePermissionInput`) reads/writes `DEPARTMENT` losslessly instead of folding it to `team`. This lights up the 11 department enforcement branches in the services that were previously unreachable. `WORKSPACE`/`ORGANIZATION` scopes and the `MANAGE` action are deliberately **not** exposed — they have zero distinct enforcement in a per-workspace tenant DB (every query is already isolated to `req.user.workspaceId`), so they remain folded to `all`/`edit` rather than becoming fake-granularity options. Regression: `rbacDepartmentScope.test.ts` (5 tests).
- *swagger* — ✅ **REMOVED (2026-07-15)** at user request — dead `config/swagger.ts` deleted and the 4 swagger deps dropped from `package.json`.
- *`exports.ts` / `exportService.ts`* — ✅ **DELETED (2026-07-15).** Both were fully dead (unmounted, unimported) and `exportService` was unscoped-by-workspace — a latent data-leak the moment anyone mounted it. Removing them eliminates that landmine. (`swagger.ts` was already deleted earlier.)
- *Silent notification swallowing* — ✅ **FIXED (2026-07-15).** The ~22 `.catch(() => {})` on notification/push dispatch (across `notificationService.ts`, `recognition.ts`, `onboardingService.ts`) now log via `logWarn('notification.dispatch.failed', …)` instead of vanishing. Still non-blocking (fire-and-forget), but failures are now observable.
- *Employee → financial-table cascade* — ✅ **FIXED (2026-07-15).** The only genuinely-financial table still on `Cascade` was `Expense` (PayrollItem/SalaryRevision/LeaveEncashment/EmployeeCompensation/LeaveLedgerEntry were already `Restrict`). Migration `restrict_expense_employee_delete` flips `Expense.employee` to `Restrict`, so a stray employee hard-delete can no longer silently destroy expense records; the workspace purge now deletes expenses explicitly before employees.
- *`route-gates.baseline.json` stale, 34 phantom CRUD services (`db.projectUser` etc.), duplicate onboarding alias mounts* — remaining dead-code/cleanup. The `-processes` mounts are intentional aliases (not a bug); the phantom services are unreachable (untyped, never imported) — deleting them is optional cleanup with build-break risk, left as a judgment call (same stance as C-6).
- *Unbounded list reads (tasks/documents/projects)* — ✅ **FIXED (2026-07-15).** All three list routes (inline handlers in `routes/tasks.ts`, `documents.ts`, `projects.ts`) now bound every query: `count` + `skip`/`take` clamped to `LIST_MAX_PAGE_SIZE` (500) via the shared `parseListPagination`/`listPaginationMeta` helpers, with `page`/`limit` express-validators and an `id` tiebreaker on each `orderBy` for stable multi-page assembly. No frontend change was needed — the generic CRUD client (`crud.ts` `list()`) already auto-follows the `pagination` envelope (from H-4), fetching pages 2..N up to a 20-page ceiling (10k rows) and returning the full set, so tables/boards keep working unchanged while each DB query is bounded. Avoids the blind-`take` truncation trap H-4 fixed. Regression: `listPagination.test.ts` (7 tests). The dead `taskService.getTasksByProject`/`projectService.getProjects` (zero callers) were left untouched.
| **Total** | **55** | |

### Low remediation (updated 2026-07-15)

**Fixed (contained):**
- **Dead link** — org-chart "View profile" pointed at a non-existent `/employees/[id]` route (404). It now opens the employee profile sheet (the node carries its source employee record), matching the directory's behavior.
- **No route-level error boundaries** — added `error.tsx`, `not-found.tsx`, `loading.tsx`, and `global-error.tsx` under `src/app`. A thrown render error now shows a recoverable "Something went wrong" (with Try-again/Home) instead of a blank white screen; 404s render a real page.
- **Mock data presented as real** — removed the dead hardcoded `DEPTS`/`LEAVE_TYPES`/`EXPENSE_CATS` option lists (forms already use live `optionsSource` records); the ⌘K palette's People group now searches the real `/api/employees` directory (fetched only while the palette is open) and opens the profile, replacing the fabricated "Sarah Chen / Marcus Reid…" names.
- **Partial unique indexes had no CI assertion** — `migrate-ci-verify.sh` now asserts all 9 hand-written partial unique indexes (`workspace_default_uq`, `currency_base_uq`, `membership_default_uq`, …) exist after migrate-deploy, so a future squash that silently drops them fails CI loudly instead of corrupting data quietly.
- **Inert security settings reading as active policy** — already honest: `AuthenticationSection` carries a prominent "Authentication policies are not enforced yet … shown for reference only" banner directly above the session-timeout / password-rotation controls. No change needed.

**Not fixed — feature-scale or policy (not contained bug fixes):**
- *Missing APIs* (`/auth/signup`, `/forgot-password`, `/reset-password`, `/accept-invite`, `POST /<entity>/bulk` for ~21 entities, recognition edit) — these are features to build, not low fixes.
- *Fabricated UI tabs* (Integrations, Billing/Invoices, Perks, Disciplinary-policies) — each needs a real backend before the tab can be truthful; they're mock because the API doesn't exist.
- *`crud.ts` archive/restore/duplicate never surfaced* (no Trash/Archived view) — a feature (soft-deleted records are invisible until a management surface exists).
- *Employee → financial-table cascade* (`Restrict` on payroll/statutory tables) — a schema migration plus a data-retention policy decision for you, not a unilateral change. Safe today because the app soft-deletes.
- *Remaining dead code* (unmounted `exports.ts`/`publicJobs.ts`, phantom `db.projectUser` services, dead middleware/limiters/hooks) — inert; deleting dead code is a judgment call left to you (same stance as C-6).

### High remediation (updated 2026-07-15)

| ID | Status | Notes |
|---|---|---|
| H-1 fake export buttons | ✅ Fixed | `quickExport()` now produces a real CSV when given rows, and tells the truth ("Export isn't available for X yet") instead of faking success when it can't. Expenses wired to real data as the reference; other feature buttons show the honest message until each passes its rows. |
| H-2 fake Save buttons | ✅ Fixed | The 3 theatre Save/Cancel footers (Notifications/Appearance/Data&Privacy) replaced with a truthful "saved automatically on this device" note (those toggles are localStorage-backed). |
| H-3 Pulse fabricated data | ✅ Fixed | Removed the silent mock fallback — empty API now renders empty states and the XLSX export never contains invented employee sentiment. |
| H-4 pagination truncation | ✅ Fixed | Generic `crud.list()` auto-follows pages (cap 20, warns if exceeded) so tables get the full set instead of a silent page 1. |
| H-5 getById scope | ✅ Fixed | Landed with C-1. |
| H-6 file proxy IDOR | ✅ Fixed | `serveFile` now does object-level authorization (document owner/scope, payroll/jobs permission) — see `uploadController.canServe`. |
| H-7 avatar/logo public read | ⚖️ Accepted | Kept public by design (avatars must render in `<img>`); the auth helper documents this explicitly. |
| H-8 position perm staleness | ✅ Fixed | Effective-permissions read now filters out soft-deleted positions; position delete + employee position-change invalidate the cache. |
| H-12 bulk delete confirm | ✅ Fixed | Employee bulk delete wrapped in a destructive confirm dialog. |
| H-13 unused rate limiters | ✅ Fixed | `sensitiveLimiter` on employee create/import/set-password; `deviceLimiter` on the iclock router. |
| H-10 DataTable error state | ✅ Fixed | Shared `DataTable` gained an error state (`isError`/`onRetry`); wired into the 8 core HR tables (employees, attendance, leave, expenses, benefits, documents, compliance, assets). A failed fetch now shows "Couldn't load this data" with a retry, not "No results found". |
| H-11 route validation | ✅ Fixed (scoped) | Added express-validator chains to the high-blast-radius routes: `payroll`, `salary-structures`, `tax-schemes`, `positions`, `roles` — malformed payroll periods/dates, non-numeric component/bracket amounts, and bad permission arrays are now rejected with 400s. The low-value long tail (~30 files) deliberately left as-is. |
| H-9 in-page action gating | ✅ Fixed | Raw destructive/approve/export buttons across 14 modules (overtime, disciplinary, projects, compliance, recognition, communication, notifications, workforce, announcements, interviews, succession, jobs, schedules, wellness) now gated on `useCan`. The shared `RowActions`/`EntityRowActions`/`ActionButton` components already gate internally, so only the ungated raw buttons needed wrapping. |
| H-14 refresh-token reuse | ✅ Fixed | Migration `20260715055147_add_session_family_reuse_detection` adds token families; rotation marks the old token used and replaying it invalidates the whole family. New test `refreshTokenReuse.test.ts` (fails on old code, passes on new). |

*Note: the DataTable error-state prop is reusable; the ~20 non-core tables can adopt it incrementally by threading their hook's `error`/`refetch`.*

### The three things that matter most

1. **A working authenticated user can read colleagues' private HR records.** Five services set an ownership filter and then overwrite it with a user-supplied query parameter (`?employeeId=`). This is a live IDOR on leave, attendance, expenses, overtime, and encashment — exactly where the sensitive personal data lives.
2. **Workspace isolation is not enforced in a whole cluster of modules.** All workspaces share one tenant DB, and `workspaceId` is the only boundary between them. Announcements, projects, tasks, spaces, messages, and onboarding/offboarding never filter on it. Three list endpoints return *every* workspace's rows with no id-guessing required.
3. **A large amount of the UI is theatre.** 26 "Export" buttons fire a fake 1.4-second toast and tell the user to check their downloads folder for a file that was never created. Three "Save changes" buttons in Settings persist nothing. The Pulse page invents named employee quotes when the API returns no data — and those fabrications can be exported to XLSX.

### What is genuinely solid (do not regress)

Verified working: no JWT secret fallbacks (boot *throws* if the secret is weak — `config/server.ts:17`); refresh tokens hashed at rest; sessions revoked on password change; login rate-limited and timing-safe against user enumeration; zero SQL-injection surface (no `$queryRawUnsafe` anywhere); effectively no XSS surface; permissions re-resolved per request and never trusted from the JWT; file uploads well-hardened (tenant-slug enforcement, path-traversal blocking, MIME allowlist, size caps, unguessable object keys); nav↔route parity is perfect (zero dead nav links, zero orphan pages); the `{success, data, message}` response envelope holds across all ~117 route/controller files; and index coverage is good (219 `@@index` across 128 models).

---

## Critical Issues

### C-1 — Row-scope IDOR: `?employeeId=` overwrites the ownership filter

**Severity:** Critical · **Module:** Leave, Attendance, Expenses, Overtime, Leave-Encashment · **Repository:** tenant-api
**File:** `services/tenant-api/src/services/leaveService.ts:187-195` (+ `attendanceService.ts:441-450`, `expenseService.ts:128-129`, `overtimeService.ts:140-148`, `leaveEncashmentService.ts:103-116`)
**Function:** `list()`

**Description:** The service builds a `where` clause from the viewer's RBAC scope, then unconditionally overwrites the ownership key with an attacker-controlled query param.

```ts
// leaveService.ts:187
if (viewer.scope === 'own') {
  where.employeeId = viewer.employeeId ?? '__none__';   // ownership filter set…
} else if (viewer.scope === 'team') { ... }

if (filters.employeeId) where.employeeId = filters.employeeId;  // …then destroyed
```

`leaveController.ts:52` passes `req.query.employeeId` straight through, and `validateList` (`routes/leave.ts:13`) does not validate it.

**Steps to Reproduce:** Log in as any user with the plain `Employee` role (scope `own`). Call `GET /api/leave?employeeId=<any-other-employee-id>`.
**Expected:** Empty result, or 403.
**Actual:** The victim's full leave history is returned — including `reason` and `document`, which the RBAC catalog explicitly marks `sensitive: true` (`rbac.ts:129-131`). Identical for `/api/attendance`, `/api/expenses`, `/api/overtime`, `/api/leave-encashment`.
**Root Cause:** Filter application order — the user-supplied filter is applied after, not intersected with, the scope filter.
**Recommended Fix:** Intersect rather than overwrite. When `viewer.scope === 'own'`, ignore `filters.employeeId` unless it equals `viewer.employeeId`; for `team`/`department`, validate the requested `employeeId` is inside the permitted set. `employeeService.getById:417-435` already does this correctly — mirror it.

---

### C-2 — Cross-workspace data leak: list endpoints return every workspace's rows

**Severity:** Critical · **Module:** Projects, Tasks, Spaces · **Repository:** tenant-api
**File:** `services/tenant-api/src/routes/projects.ts:85-87`, `routes/tasks.ts:98-101`, `routes/spaces.ts:34`

**Description:** All workspaces live in a single tenant DB; `workspaceId` is the *only* isolation boundary (`schema.prisma:634`). These three live, mounted list endpoints filter on `deletedAt` only:

```ts
// routes/projects.ts:85
const where: any = { deletedAt: null };     // no workspaceId
const rows = await (db as any).project.findMany({ where, include: projectInclude });
```

```ts
// routes/spaces.ts:34
const rows = await (db as any).space.findMany({ where: { deletedAt: null } });
```

**Steps to Reproduce:** As a member of Workspace A with `projects:view`, call `GET /api/projects`, `/api/tasks`, or `/api/spaces`.
**Expected:** Only Workspace A's rows.
**Actual:** Every workspace's projects/tasks/spaces in the tenant, including names, descriptions, and nested relations.
**Root Cause:** These routes hand-roll their data layer with `(db as any)` casts (bypassing type-checking) instead of using the typed services — and never added the workspace filter. Note `middleware/projectAuth.ts` looks like the intended guard and is **never imported**.
**Recommended Fix:** Add `workspaceId: req.user!.workspaceId!` to every `where` in these three route files. No id guessing is needed to exploit this, so it should be fixed first among the isolation bugs.

---

### C-3 — Cross-workspace IDOR by id: announcements, onboarding, offboarding

**Severity:** Critical · **Module:** Announcements, Onboarding, Offboarding · **Repository:** tenant-api
**File:** `services/tenant-api/src/services/announcementService.ts:105,128,160,199,229` · `onboardingService.ts:110-211` · `offboardingService.ts:67-337`

**Description:** These services are live (wired at `routes/announcements.ts:8,56`, `routes/onboarding.ts`, `routes/offboarding.ts`) and never accept or apply `workspaceId` on read/update/delete paths. Verified:

```ts
// announcementService.ts:105  (list)
const where: any = { deletedAt: null };          // no workspaceId
// announcementService.ts:128 (getById)
const row = await db.announcement.findFirst({ where: { id, deletedAt: null } });
```

Worst case is `announcementService.bulk()` (`:229`) — `updateMany({ where: { id: { in: ids } } })` allows **mass cross-workspace delete/archive by id list**. `announcementService.create()` (`:144`) *does* set `workspaceId`, which proves the column is meant to scope.
Additionally `routes/announcements.ts:84` notifies `db.user.findMany({ where: { id: { not: actor.userId } } })` — every user in the **tenant**, not the workspace.

**Recommended Fix:** Thread `workspaceId` through these three services (list/get/update/remove/bulk) as the other services do.

---

### C-4 — `Message` model has no `workspaceId` (schema-level isolation gap)

**Severity:** Critical · **Module:** Communication · **Repository:** prisma-tenant
**File:** `packages/prisma-tenant/schema.prisma` (model `Message`, ~3096) — verified: **zero** `workspaceId` fields.

**Description:** Every other collaboration model (`Group`, `Space`, `Project`, `Task`, `Announcement`) carries a required `workspaceId`. `Message` does not. Direct messages are therefore tenant-wide, not workspace-scoped, and `communicationService.ts:371,391` fetches messages by id with no workspace check.
**Root Cause:** Schema omission. This makes C-5 **unfixable in service code alone** — chat isolation requires a migration.
**Recommended Fix:** Add `workspaceId` to `Message` (+ index), backfill from the sender's membership, then filter in `communicationService`.

---

### C-5 — 18 of 22 `communication` routes have no permission gate

**Severity:** Critical · **Module:** Communication · **Repository:** tenant-api
**File:** `services/tenant-api/src/routes/communication.ts:16-139`

**Description:** Only the four "Alerts" routes (149, 174, 211, 242) carry a `communication:*` gate. Everything else is `authenticateToken`-only — including workspace-wide destructive operations: `POST /groups` (63), `POST /groups/:id/members` (102), `DELETE /groups/:id/members/:userId` (110), `PUT /groups/:groupId` (129), **`DELETE /groups/:groupId` (139)**.
**Actual:** Revoking `communication:view` hides the sidebar item but leaves the entire chat API open. Combined with the frontend not gating in-page actions for this module, a user without permission can actually **delete groups and remove members successfully** (elsewhere the equivalent button merely 403s).
**Recommended Fix:** Gate group mutations with `communication:create` / `:edit` / `:delete`; keep self-service DM routes ungated but scope them by `userId`.

---

### C-6 — Public careers API is fully built but never mounted (404)

**Severity:** Critical · **Module:** Jobs / Career API · **Repository:** tenant-api
**File:** `services/tenant-api/src/routes/publicJobs.ts` — **not imported anywhere in `src/`** (verified by full-tree grep).

**Description:** The entire public job board (`/v1`, `/v1/listings`, `/v1/listings/:id`, `/v1/applications`) is unreachable. Its whole dependency tree is dead with it: `controllers/publicJobController.ts`, `middleware/jobBoardApplySecret.ts`, `middleware/publicJobsCors.ts`, `middleware/rateLimitsPublicJobs.ts`, `doc/publicJobsIntegration.ts`.
Meanwhile the **frontend actively depends on it**: the BFF proxy whitelists `public/jobs` paths (`apps/tenant-web/src/app/api/[...path]/route.ts:35`), Settings → Jobs → Career API generates integration snippets pointing at it, and the admin endpoints that configure it (`routes/settings.ts:83-96` — CORS origins, apply-secret rotation) are live and mounted.
**Actual:** Every public job listing and every candidate application 404s. Any customer following the generated snippet gets a dead endpoint. CLAUDE.md documents this as a shipping feature.
**Recommended Fix:** Mount it (`app.use('/api/public/jobs', publicJobsRoutes)`) and verify `publicJobsDynamicCors()` is wired, since the main CORS allowlist does **not** honor the per-workspace `job_board_settings.allowed_cors_origins`.

---

### C-7 — `settings:edit` is effectively super-admin (privilege escalation)

**Severity:** Critical · **Module:** RBAC · **Repository:** tenant-api
**File:** `services/tenant-api/src/services/roleService.ts:90-111` + `routes/roles.ts:15,18`

**Description:** `roleService.create` applies **no ceiling** on the permissions a new role may contain, and both role creation and role assignment are gated on `settings:edit` — which the seeded **HR Manager** role holds.
**Steps to Reproduce:** As HR Manager, `POST /api/roles` with a permission set containing every module × every action (including `workspace:delete`, which `HR_MANAGER_EXCLUDED_MODULES` deliberately withholds), then assign it to yourself.
**Actual:** Full escalation to super-admin-equivalent. The only real boundary is the `SUPER_ADMIN_ROLE_NAME` name check at `roleService.ts:200`.
**Recommended Fix:** Enforce a ceiling — an actor may only grant permissions they themselves hold. (`guardrailService.ts` appears to be the intended mechanism; it is dead code and additionally resolves roles without a `workspaceId` filter at `:65,:132`.)

---

### C-8 — Biometric device auth: fail-open key + plaintext credential logging

**Severity:** Critical · **Module:** Biometric · **Repository:** tenant-api
**File:** `services/tenant-api/src/middleware/deviceAuth.ts:49` and `:96`

**Description:** Two defects on the app's only unauthenticated ingress:

```ts
// :49 — fail-open: a device row with no key set accepts ANY CommKey
const keyValid = !device.commKeyHash || await bcrypt.compare(commKey, device.commKeyHash);
```
Knowing only the serial number — printed on the device chassis — is then enough to push forged attendance punches.

```ts
// :96 — the device's shared secret is persisted in cleartext
queryParams: req.query as Record<string, string>,   // req.query contains CommKey
```
Every heartbeat writes the plaintext CommKey into `BiometricDeviceLog.queryParams`, sitting next to its own bcrypt hash — including on `AUTH_FAILED` paths, so failed guesses are recorded too.

**Recommended Fix:** Require a non-empty `commKeyHash` (fail closed); redact `CommKey` from `queryParams` before logging. Also apply the already-written-but-unused `deviceLimiter` to bound brute-force.

---

## High Issues (summary)

| ID | Severity | Finding | Location |
|---|---|---|---|
| H-1 | High | **26 fake Export buttons.** `quickExport()` runs `setTimeout(1400)` then toasts *"exported — check your downloads"*. No fetch, no Blob, no file. 26 call sites across 11 modules. | `apps/tenant-web/src/lib/orbita/action-registry.ts:1684` |
| H-2 | High | **3 fake "Save changes" buttons** — `onClick={() => toast.success("Settings saved")}`, sitting beside two identical-looking buttons that *do* persist. Their "Cancel" buttons reset nothing. Toggles in those tabs persist to `localStorage` only. | `settings.tsx:1264, 1389, 1544` |
| H-3 | High | **Pulse invents employee data.** When the API returns nothing, the page renders fabricated named quotes ("Sarah Chen", "Marcus Reid"…) as real feedback — **and feeds them into the XLSX export**. | `team-pulse.tsx:57-106, 351-352, 618-619` |
| H-4 | High | **Pagination silently truncates.** The generic CRUD client does `return res.data ?? []` and discards the `pagination` envelope; backends cap at 500. Leave and audit-logs silently show page 1 only. Employees/attendance carry bespoke workarounds for exactly this bug. | `apps/tenant-web/src/services/crud.ts:92-95` |
| H-5 | High | **`getById` enforces only `own` scope.** A `team`-scoped manager can read *any* record in the workspace by id — no team/department branch exists. | `leaveService.ts:216`, `attendanceService.ts:483`, `expenseService.ts:143`, `overtimeService.ts:157`, `leaveEncashmentService.ts:129` |
| H-6 | High | **File proxy has no object-level authorization.** Tenant-scoped but not row-scoped: any authenticated user can stream any payslip/document/résumé in their tenant given the object key. Row-scoping on the *metadata* endpoints is bypassed by hitting the file proxy directly. | `uploadController.ts:102-170` |
| H-7 | High | **`avatars`/`logos` bypass authentication entirely**, and the MinIO bucket policy makes them world-readable. MIME is trusted from the client `Content-Type` (no magic-byte sniffing). | `routes/uploads.ts:31-38`, `storageService.ts:54-65` |
| H-8 | High | **Position permissions go stale.** Changing an employee's `positionId` never calls `invalidateEffectivePermissions()`; and `positionService.bulkAction('delete')` has no employee guard while `effectivePermissions.ts:143` reads `positionPermission` **without checking `deletedAt`** — so a deleted position keeps granting its permissions forever. | `employeeService.ts:836`, `positionService.ts:110-129` |
| H-9 | High | **19 feature modules gate the nav item but not the in-page actions.** Delete/approve/export buttons render unconditionally for view-only users (they 403 on click — except in `communication`, where per C-5 they succeed). | `announcements`, `analytics`, `audit-logs`, `biometric`, `communication`, `compliance`, `disciplinary`, `interviews`, `jobs`, `notifications`, `org-chart`, `overtime`, `projects`, `recognition`, `schedules`, `succession`, `team-pulse`, `wellness`, `workforce` |
| H-10 | High | **Failed API calls render as "No results found."** `DataTable` has no `loading`/`error`/`refresh` props, and only 3 of 34 features read `isError`. A 500 is indistinguishable from an empty tenant. | `components/shared/data-table.tsx`; app-wide |
| H-11 | High | **Missing validation on 35+ route files.** Highest impact: `roles.ts:15-20` (unvalidated RBAC permission payloads), `payroll.ts:25,31-37` (payroll run creation/approval), `salary-structures.ts:16` / `tax-schemes.ts:16` (raw arrays), `positions.ts:20` (`setPermissions`). | see §"Missing Validation" |
| H-12 | High | **Bulk delete with no confirmation dialog** — fires straight from the DataTable bulk bar. (`performance.tsx:367` does it correctly, with `onConfirm`.) | `employees.tsx:239-245` |
| H-13 | High | **`sensitiveLimiter` is never applied.** Admin password-reset (`employees.ts:74`) and employee creation fall back to the general bucket: 3000 req/15 min. Two other limiters (`deviceLimiter`, `looseLimiter`) are also dead. | `middleware/rateLimiting.ts:92,105,117` |
| H-14 | High | **No refresh-token reuse detection.** Single-session model; a stolen 7-day refresh token, if redeemed first, just logs the victim out. No family invalidation, no alert. | `authService.ts:196-221` |

---

## Module-wise Audit

Legend: ✅ working · ❌ broken · ⚠ missing · 🔄 incomplete

| Module | Status | Notes |
|---|---|---|
| **Dashboard** | ✅ | Real API, error state handled. One of only 3 modules checking `isError`. |
| **Employees** | ✅ | The reference implementation: correct scope enforcement, field-level permissions, import, real export. ❌ bulk delete has no confirm (H-12). |
| **Payroll** | ✅ | Correct row-scoping + field filtering. ⚠ no bulk endpoint; `generate` skips `applyRowScope`. |
| **Attendance** | ❌ | Scope IDOR (C-1), `getById` team scope missing (H-5). Export is real. |
| **Leave** | ❌ | Scope IDOR (C-1) exposing `reason`/`document` (marked sensitive). Pagination truncates (H-4). Export is fake. |
| **Leave-Encashment** | ❌ | Scope IDOR (C-1). Export fake. No pagination. |
| **Expenses** | ❌ | Scope IDOR (C-1). Hard cap of 500 with no paging — the 501st expense is unreachable. Export fake. |
| **Overtime** | ❌ | Scope IDOR (C-1). Export fake. In-page actions ungated. |
| **Communication** | ❌ | 18 ungated routes incl. group delete (C-5); no `workspaceId` on `Message` (C-4); "Message deleted" toast that deletes nothing (`communication.tsx:416`); 4-second polling. |
| **Projects / Tasks / Spaces** | ❌ | Cross-workspace leak on all list endpoints (C-2). Live routes hand-roll `(db as any)` while typed services sit dead — and those dead services call a **nonexistent `db.projectUser` model**. |
| **Announcements** | ❌ | Cross-workspace read/update/**mass delete** (C-3). Notifies every user in the tenant. |
| **Onboarding / Offboarding** | 🔄 | Cross-workspace IDOR (C-3). No bulk, no export, no restore. Offboarding shows an Export button wired to nothing. |
| **Jobs / Recruitment** | 🔄 | Internal CRUD works. **Public careers API 404s entirely** (C-6). Unbounded `findMany`. |
| **Settings** | 🔄 | General/Organization/Workspaces/Departments/Currencies/RBAC are real. **Integrations, Billing, Notifications, Appearance, Data & Privacy are fabricated** — incl. a fake "$4,960.00 next invoice". |
| **Team** | 🔄 | Read-only. Gated on `settings:view` instead of `team:view`, so a People Manager holding `team:view` is *denied* the team roster. |
| **Benefits** | 🔄 | CRUD + field permissions real. `PERKS` and `WELLNESS_PROGRAMS` tabs hardcoded — the latter duplicating a working `/api/wellness`. |
| **Disciplinary** | 🔄 | Cases real (field-filtered). `POLICIES` tab hardcoded; "Policies"/"Policy library"/"View" buttons are toasts. Typed service is dead; route hand-rolls. |
| **Wellness** | 🔄 | CRUD real. `RESOURCES` tab hardcoded; resource CTAs are toasts. |
| **Recognition** | 🔄 | List/create/delete real. **No PUT/PATCH at all** — recognitions cannot be edited. 3 "coming soon" primary actions. |
| **Interviews** | 🔄 | CRUD real. `handleAiOptimize` (`:403`) **fabricates an AI result** in a toast with no API call. |
| **Compliance** | ✅ | CRUD, field policy, real CSV export, refresh. |
| **Assets** | ✅ | Full CRUD + field permissions + error state. ⚠ no audit-log entries. |
| **Documents** | ✅ | CRUD + real export + row-scoping — but the file proxy bypasses that scoping (H-6). |
| **Performance** | ✅ | The only module with a *real* bulk delete and a real server export. |
| **Org-chart** | ❌ | "View Profile" links to `/employees/[id]` — **a route that does not exist**. Guaranteed 404. |
| **Audit-logs** | 🔄 | List real. Export fake. Renders "No audit events" while simultaneously saying "Loading events…". |
| **Analytics** | ✅ | Real server export, real filters. Unbounded scans (perf). |
| **Notifications** | ✅ | Self-scoped by `userId`. ⚠ no bulk. |
| **Biometric** | 🔄 | Device auth fail-open + plaintext key logging (C-8). Export fake. |
| **Succession / Workforce / Shifts** | 🔄 | CRUD real, client-side CSV export real. In-page actions ungated. Workforce "Set as plan" is a lying toast. |
| **Team-Pulse** | ❌ | Invents employee quotes on empty API (H-3) and exports them. |
| **Approvals subsystem** | ⚠ | `ApprovalRequest`/`ApprovalDecision`/`ApprovalWorkflow`/`ApprovalWorkflowStep` are **schema-only** — seeded, never read. Leave/expense approvals are hardcoded in their services. |

---

## Frontend ↔ Backend Mapping Issues

1. **Frontend calls endpoints that do not exist** (latent 404s — no page invokes them yet, but the BFF whitelists them as public): `POST /api/auth/signup`, `/api/auth/forgot-password`, `/api/auth/reset-password` (`lib/api/auth.ts:111,151,158`). The BFF also whitelists `auth/register` and `auth/accept-invite`, which likewise don't exist.
2. **34 phantom CRUD services.** `services/crud.ts:63` kebab-cases an entity key into `/api/<kebab>` — for 34 entities with no backend route (`/api/channels`, `/api/messages`, `/api/legal-entities`, `/api/time-entries`, `/api/skills`, `/api/sessions`, …). Its own header comment admits the routes are "provisional". They 404 the moment anyone wires the hook.
3. **Method drift: PATCH vs PUT.** `crud.ts:110` always sends PATCH; `disciplinary`, `wellness`, `recognition`, `awards`, `salary-revisions`, `audit-logs`, `cities`, `countries` expose only PUT (or nothing). Two modules already ship hand-written PUT workarounds — the generic `update`/`bulkAction`/`duplicate` on those entities is a trap.
4. **`/bulk` and `/:id/duplicate` are assumed universal but aren't.** `crud.ts` exposes them for every entity; `/bulk` exists on ~30 routers, `/:id/duplicate` on 10.
5. **Pagination envelope discarded** (H-4).
6. **Duplicate mounts:** `app.ts` mounts the same router at `/api/onboarding` *and* `/api/onboarding-processes` (same for offboarding), doubling the surface.

---

## RBAC Issues

- **Un-grantable permissions:** `attendance:view_all` and `leave:view_all` (`routes/exports.ts:31,44`) — `view_all` is not in `PermissionAction`. The `as any` cast let them through the type system; they can never appear in `req.userPermissions`, so those routes 403 for everyone.
- **Destructive routes gated on `:edit`** where a `:delete` action exists and is seeded: `jobApplications.ts:14,17`, `succession-candidates.ts:15`, `leave-balances.ts:47,50`, `schedule-assignments.ts:14,17`, `tax-schemes.ts:17`, `salary-structures.ts:17`.
- **Writes gated on a `view` action:** every 1:1 write (create/edit/delete/bulk) is gated `requireAnyPermission(['employee:view','team:view'])` (`one-on-ones.ts:35-39`). Every seeded role holds `employee:view` — so 1:1 writes are effectively ungated and un-revokable.
- **Module mismatch:** `GET /api/team/members` gated `settings:view` instead of `team:view` (`team.ts:9`).
- **The `import` action gates nothing.** It's in the catalog and rendered in the Role Builder; zero routes use it (`POST /api/employees/import` is gated `employee:create`).
- ~~**Field-level permissions enforced on 5 of 35 modules.**~~ **FIXED** — now enforced (read-side) on all ~26 CRUD modules; see the Medium remediation note above.
- ~~**Scope drift:** the UI can only express `own|team|all`…~~ **FIXED** — `department` is now first-class end-to-end; `WORKSPACE`/`ORGANIZATION`/`MANAGE` intentionally kept folded (no distinct enforcement in a per-workspace model). See the Medium remediation note above.
- **`route-gates.baseline.json` is useless and stale.** `dump-route-gates.ts:44` records `fn.name`, but `requirePermission(...)` returns an anonymous arrow — so every gate serializes as `"middleware"`, never the permission string. It cannot detect an ungated route. It also lists routes that no longer exist and omits `/api/leave` entirely. Nothing in CI consumes it.

---

## Mock Data Usage

| Page / Tab | Const | File:line | Real API exists? |
|---|---|---|---|
| Settings → Integrations | `INTEGRATIONS` | `settings.tsx:169` → rendered `:1122` | No |
| Settings → Billing | `INVOICES` + inline "$4,960.00" | `settings.tsx:192` → `:1454` | No |
| ~~Benefits → Perks~~ **FIXED** | ~~`PERKS`~~ real `Perk` model + `/api/perks` CRUD, wired with create/delete + empty state | `benefits.tsx` | **Yes — built** |
| Benefits (wellness card) | `WELLNESS_PROGRAMS` | `benefits.tsx:136` → `:552` | **Yes — `/api/wellness` is live and used elsewhere** |
| Wellness → Resources | `RESOURCES` | `wellness.tsx:130` → `:515` | No |
| ~~Disciplinary → Policies~~ **FIXED** | ~~`POLICIES`~~ real `DisciplinaryPolicy` model + `/api/disciplinary-policies` CRUD, wired with create/delete + empty state | `disciplinary.tsx` | **Yes — built** |
| ~~Global ⌘K palette~~ **FIXED** | ~~`RECENT_PEOPLE` (Sarah Chen, Marcus Reid…)~~ now searches real `/api/employees` | `command-palette.tsx` | **Yes — wired** |
| Global AI panel | `SAMPLE_CONVO` — fabricated attendance stats presented as real | `ai-assistant.tsx:32` → `:48` | No AI backend |
| **Pulse (silent fallback)** | `CATEGORIES`, `SENTIMENT_TIMELINE`, `WORDS`, `COMMENTS`, `TRENDS` | `team-pulse.tsx:57-106` | **Yes** — fallback fires on error/empty and fabricates named employee quotes, which are then exportable |
| ~~Create modals~~ **FIXED** | ~~`DEPTS`, `LEAVE_TYPES`, `EXPENSE_CATS`~~ dead consts removed; forms use live `optionsSource` | `action-registry.ts` | **Yes — wired** |

**No page is entirely backend-free** — all 34 reach tenant-api. The gaps are tab-level.

---

## Dead Code

- **Unmounted routers:** `routes/publicJobs.ts` (C-6, drags its whole dependency tree with it), `routes/exports.ts` (+ `services/exportService.ts`, which is *also* unscoped by workspace).
- **33 of 277 tenant-api files are unreachable** from `server.ts`. Because `tsconfig.json` relies on the import graph, **none of it is type-checked** — which is how a latent crash survives: `projectService.ts`, `taskService.ts`, and `middleware/projectAuth.ts` all call **`db.projectUser`, a model that does not exist** (the schema has `ProjectMember`). Same for `pulseService.ts` (`db.pulseSurvey`), `permissionGroupService.ts`, `userPermissionService.ts`.
- **Duplicate data layers:** `routes/projects.ts`, `tasks.ts`, `spaces.ts`, `disciplinary.ts`, `wellness.ts` reimplement their data layer inline with `(db as any)` while the corresponding typed services sit unused. Two implementations of every operation — and the live one is the untyped one.
- **Dead middleware:** `idempotency.ts` (no route has idempotency — relevant for payroll runs), `projectAuth.ts`, `publicJobsCors.ts`. **Dead limiters:** `sensitiveLimiter`, `deviceLimiter`, `looseLimiter`.
- **Dead utils:** `utils/pagination.ts` (imported only by the dead `testController`), `utils/accessScope.ts` (still has a passing test suite), `config/swagger.ts` (669 lines, never served — and still documents `companyId`, which no longer exists).
- **Dead tables:** `FieldPermission`, `ApprovalRequest`, `ApprovalDecision`, `ApprovalWorkflow(+Step)`, `InterviewPanelist`, `ActivityLog`, `Setting`.
- **Dead frontend:** `crud.ts`'s `archive`/`restore`/`duplicate` are implemented end-to-end on the backend and **never called from any UI** — with no Trash/Archived view anywhere, a soft-deleted record is permanently invisible. Unused hooks: `useUsers`, `useLegalEntities`, `useMessages`, `useCities`, `useCountries`, `useRewardItems`, and 5 more.

---

## Broken UI

**Buttons that lie** (report success, do nothing): `settings.tsx:1264/1389/1544` (Save changes ×3), `communication.tsx:416` ("Message deleted"), `workforce.tsx:859` ("set as active plan"), `interviews.tsx:403` (fabricated AI result), plus 26 `quickExport()` call sites.
**Buttons with no handler at all:** `settings.tsx:245` (invoice "PDF"), `:1448` ("Export all"), `:1420`/`:1421` (Upgrade / Compare plans). **~22 of 28 DataTables render an Export button wired to `undefined`** (`exportable` defaults to `true`).
**"Coming soon" toasts:** `recognition` (×3), `disciplinary` (×3), `communication` (×7), `team-pulse` (×2), `audit-logs`, `wellness`, `projects.tsx:1015` ("Edit" → *"Fields are editable inline above"*).
**Dead link:** ~~`org-chart.tsx:846` → `/employees/[id]`, a route that doesn't exist.~~ **FIXED** — now opens the employee profile sheet.
**Permanently disabled with real-looking values:** `settings.tsx:1066` (Session timeout "1 hour"), `:1078` (Password rotation "90 days") — inert, but read as configured policy.
**Missing:** ~~no `error.tsx`, `loading.tsx`, `not-found.tsx`, or `global-error.tsx` anywhere in `src/app` — zero route-level error boundaries.~~ **FIXED** — all four added under `src/app`.

---

## Missing APIs

`POST /api/auth/signup` · ~~`/forgot-password` · `/reset-password`~~ **IMPLEMENTED (2026-07-15)** · `/register` · `/accept-invite` — signup/register/accept-invite still unimplemented. Forgot/reset-password now fully built: `PasswordResetToken` model + migration, `authService.createPasswordResetToken`/`resetPasswordWithToken` (single-use, 1h TTL, sha256-hashed, all-sessions-revoked-on-reset, no email enumeration), controller + rate-limited routes, dedicated BFF routes (slug via subdomain or body), and `/forgot-password` + `/reset-password` pages. The login page's fake "Forgot password?" toast now links to the real page. Tests: `passwordReset.test.ts` (6).
~~`PUT|PATCH /api/recognition/:id` — recognitions can never be edited.~~ **FIXED (2026-07-15)** — added `PATCH`/`PUT /api/recognition/:id` (sender or `recognition:edit`, editable: badge/message/isPublic/points).
~~`POST /api/<entity>/bulk` for ~21 entities the frontend assumes it exists on.~~ **RESOLVED (2026-07-15)** — audited every entity that calls `performBulkDelete`; all already had `/bulk` except `disciplinary`, which now has a workspace-scoped bulk soft-delete. (The "~21" was stale — most were added since the audit.)
No integrations or billing/invoices API. ~~perks, disciplinary-policies~~ **BUILT (2026-07-15)** — new `Perk` and `DisciplinaryPolicy` models + migration + workspace-scoped CRUD (gated by the existing `benefits` / `disciplinary` RBAC modules, so admins can already restrict them) + frontend wiring replacing the mock tabs. Integrations + billing remain (need external-service decisions).
No import endpoint other than employees.

---

## Performance Issues

- **N+1:** employee CSV import does a `findFirst` + full `create`/`update` per row with no transaction (`employeeService.ts:961`); iClock does a `findFirst` per punch on the device's whole resent buffer (`iclockService.ts:135`); plus `countryComplianceService.ts:229,394`, `shiftTemplateService.ts:192`, `leaveService.ts:591`, `workspaceService.ts:511-584`.
- **Unbounded queries: 155 of 179 `findMany` calls have no `take`.** Worst: all-messages-in-channel (`communicationService.ts:518`), all tasks/documents/projects/spaces with nested includes, full employee/job scans per analytics call (`analyticsService.ts:142,159,357`), full `leaveRequest` scan on **every leave submit** (`leaveRules.ts:209`). *(Update 2026-07-15: tasks/documents/projects list routes now bounded via server-side pagination — see Medium remediation. Spaces + the others remain.)*
- **Polling storm:** 7 always-on polls — communication at 8s/4s/10s/4s, notifications at 20s/30s/20s. The rate limiter had to add an explicit `skip()` for `/api/communication` because **the app was tripping its own rate limit** (`rateLimiting.ts:44`). That's a workaround, not a fix.
- **God components (>800 lines):** 12 feature files, led by `settings.tsx` (1807), `compliance.tsx` (1417), `projects.tsx` (1330).

---

## Security Issues

Ranked: C-1 (scope IDOR) → C-2/C-3/C-4/C-5 (workspace isolation + ungated chat) → C-7 (privilege escalation) → C-8 (device fail-open + plaintext key logging) → H-6/H-7 (file authorization) → H-13 (unapplied rate limiters) → H-14 (no refresh-token reuse detection).

**Verified clean:** no JWT secret fallback (boot throws on a weak secret), no SQL injection, no XSS, no sensitive logging (140 `console.*` are all boot/seed banners), no `passwordHash` reaching any response body, login timing-safe and rate-limited, path traversal blocked, permissions never trusted from the JWT.

---

## Database Issues

- **`Message` lacks `workspaceId`** (C-4) — blocks chat isolation without a migration.
- ~~**The 9 partial unique indexes in `0_init` have no CI assertion.**~~ **FIXED (2026-07-15)** — `migrate-ci-verify.sh` now asserts all nine (`workspace_default_uq`, `employee_compensation_open_uq`, …) exist in `pg_indexes` after migrate-deploy and fails CI if any is missing, so a future squash regenerated from `schema.prisma` can't silently drop them.
- **Employee cascade:** ~~deleting an `Employee` cascades into … `Expense` …~~ **FIXED (2026-07-15)** for the financial record — `Expense.employee` is now `Restrict` (migration `restrict_expense_employee_delete`), joining PayrollItem/SalaryRevision/LeaveEncashment/EmployeeCompensation which were already `Restrict`. The remaining cascades (Attendance, LeaveRequest, PerformanceReview, EmployeeAssignment) are HR records, not statutory financial data, and stay `Cascade`; the app soft-deletes regardless.
- 8 dead tables (see Dead Code); `swagger.ts` still documents the long-removed `companyId`.

---

## Final Checklist

- [x] All pages verified — 34/34 traced to their feature module and API calls
- [x] All APIs verified — 77 route files, mounts cross-checked against `app.ts`
- [x] All buttons verified — dead/lying controls enumerated with `file:line`
- [x] All forms verified — validation, error display, double-submit, reset
- [x] All CRUD verified — matrix built from route+hook+UI evidence
- [x] All RBAC verified — gates, catalog drift, scope, field policy, cache invalidation
- [x] All routes verified — nav↔route parity confirmed (clean); one dead link found
- [x] All navigation verified — sidebar, route guards, orphans
- [x] All workflows verified — per-module list→create→edit→delete→export traced
- [x] All edge cases verified — empty/error states, permission denied, deleted records, concurrency

---

## Recommended Fix Order

1. **C-1** (scope IDOR) — smallest diff, largest exposure. Five `list()` methods.
2. **C-2** — add `workspaceId` to three `where` clauses in `routes/{projects,tasks,spaces}.ts`.
3. **C-5** — gate the 18 communication routes.
4. **C-3** — thread `workspaceId` through announcement/onboarding/offboarding services.
5. **C-8** — fail closed on empty `commKeyHash`; redact `CommKey` from logs.
6. **C-7** — permission ceiling on role creation.
7. **C-6** — mount or delete `publicJobs.ts` (decide the feature's fate).
8. **C-4** — migration adding `Message.workspaceId`.
9. **H-1/H-2/H-3** — the honesty pass: delete `quickExport()` and every fake Save/toast, or implement them. Users currently cannot tell which buttons work.
10. Everything else, per the tables above.

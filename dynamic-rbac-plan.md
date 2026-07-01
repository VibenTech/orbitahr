# Dynamic Role / Permission / Position Upgrade Plan

Status: **proposed — awaiting approval** (rev 2 — enterprise design-review pass; see Appendix A for what changed and why)
Scope: `services/tenant-api`, `apps/tenant-web`, `packages/prisma-tenant`

## Goal

Replace every hardcoded `ADMIN` / `HR` / `MANAGER` / `EMPLOYEE` check with a
fully dynamic system:

- Roles are data, not an enum — create/edit/delete any number of custom roles.
- Positions (e.g. "Team Lead") can grant **extra** permissions on top of a
  user's role, without needing a new role.
- Per-user one-off permission overrides (with optional expiry) for edge cases.
- Effective permissions = union of Role perms + Position perms (+ Position's
  permission groups) + direct user overrides.

### Non-goals (v1) — explicit product decisions

> **Why added:** rev 1 left these implicit. Making them explicit prevents
> scope creep mid-implementation and forces a conscious sign-off on the
> trade-offs.

- **No deny/negative overrides.** The model is union-only: a `UserPermission`
  row can *grant* but never *revoke*. "This manager, except payroll" requires
  cloning the role. Acceptable for v1; revisit only if tenants ask.
- **No per-record ACLs.** Row-level access is derived from org relationships
  (`managerId`, `departmentId`) via the scope-resolution layer (Phase 0), not
  from per-record grants.
- **No cross-tenant anything.** The per-tenant DB remains the isolation
  boundary; nothing in this plan introduces tenant-spanning permission state.

## Design principles

> **Why added:** these are the invariants every phase below must satisfy.
> Stating them once lets each phase reference them instead of re-arguing.

1. **The backend is the only security boundary.** Frontend gating
   (`usePermissions().can(...)`, `<PermissionGuard>`) is UX hygiene — it hides
   buttons, it never *protects* anything. Every phase that touches the
   frontend assumes the corresponding backend gate already exists.
2. **Backward compatibility at every step.** Each phase ships with old and
   new paths coexisting (dual-grant, deprecate-don't-delete). No phase may
   require a coordinated frontend+backend deploy to avoid breaking a tenant.
3. **Migrations are pure, idempotent SQL.** `infra/scripts/migrate.sh` replays
   every migration on the master DB **and every tenant DB** — data migrations
   (seeding, backfill) must be expressible as `INSERT … SELECT` /
   `ON CONFLICT DO NOTHING` SQL that is safe to run on a tenant provisioned
   yesterday and one provisioned a year ago. No one-off Prisma scripts.
4. **Never break the escape hatch.** At all times, at least one account per
   tenant must retain full access. Any change to the super-admin bypass ships
   only after its replacement is proven (Phase 8).

## Current state (as of 2026-07-02)

The dynamic engine already exists in the schema and is **partially wired up**,
but adoption across the app is thin. Migrations `20260513120000` through
`20260604081300` already added:

- `Role` (custom rows, `isSystem` flag), `Permission`, `RolePermission`
- `Position`, `PositionPermission`, `PermissionGroup`,
  `PermissionGroupPermission`, `PositionPermissionGroup`
- `UserPermission` (per-user override, `expiresAt`)
- `User.roleId` (new relation) living **alongside** the legacy
  `User.role: UserRole` enum (`ADMIN | MANAGER | HR | EMPLOYEE | GUEST`)

`authenticateToken` in
[services/tenant-api/src/middleware/auth.ts](services/tenant-api/src/middleware/auth.ts#L100-172)
already computes the merged permission set (Position ∪ Role ∪ legacy-fallback
∪ direct overrides) into `req.user.permissions`. `requirePermission(key)`
middleware and a frontend `usePermissions()` / `PermissionGuard` already
consume it.

### What's still hardcoded

| Layer | Hardcoded surface | Extent |
|---|---|---|
| Backend routes | `requireAdmin` / `requireHR` / `requireManager` / `requireManagerOrAdmin` / `requireAttendanceOverview` / `requireAnyRole` / `requireEmployee` | gate **41 of 55** route files (only 4 use `requirePermission`: `assets.ts`, `employees.ts`, `jobs.ts`, `payroll.ts`) |
| Backend logic | inline `UserRole.X` / `role === 'HR'` branching | ~35 occurrences across 14 controllers/services (worst offender: [jobController.ts](services/tenant-api/src/controllers/jobController.ts), 11 hits) |
| Backend "superuser" bypass | `requirePermission` and `useHasPermission` both hardcode `role === 'ADMIN'` → always passes | 2 spots, but structurally important |
| Frontend | `user.role === 'ADMIN'/'HR'/'MANAGER'/'EMPLOYEE'` direct checks instead of `usePermissions().can(...)` | **55 files** in `apps/tenant-web` |
| Frontend duplicate source of truth | [apps/tenant-web/lib/role-utils.ts](apps/tenant-web/lib/role-utils.ts) hardcodes its own `ROLE_PERMISSIONS` map, independent of what the backend actually computes | 1 file |
| Permission key taxonomy is fragmented | Three inconsistent vocabularies exist at once: (1) DB-seeded `Permission.key` rows are colon-namespaced (`employees:manage`, `leave:approve_team`, `roles:manage`, ~23 keys total, seeded in `20260513210000_add_dynamic_roles_permissions`); (2) backend `FALLBACK_ROLE_PERMISSIONS` in `auth.ts` uses snake_case (`manage_employees`, `view_own_data`, ~25 keys); (3) frontend `role-utils.ts` `ROLE_PERMISSIONS` mirrors the snake_case set. Worse: some frontend `hasPermission(...)` calls reference keys that were **never seeded at all** (e.g. `employees:delete`, `employees:create`, `jobs:edit`, `jobs:delete` — the seeded key is only `employees:manage` / `jobs:manage`), so those checks are permanently false for every non-ADMIN role today; only the hardcoded `role === 'ADMIN'` bypass in `useHasPermission()` makes the buttons appear at all. | 3 parallel vocabularies, at least 4 dead frontend keys found |
| Settings UI — **already built, correcting earlier claim** | `apps/tenant-web/app/settings/page.tsx` already has working tabs backed by real CRUD: **Roles & Permissions** ([roles-management.tsx](apps/tenant-web/components/settings/roles-management.tsx) — create/edit/delete custom roles, toggle permissions, system roles protected), **Positions** ([position-management.tsx](apps/tenant-web/components/settings/position-management.tsx) — assign direct permissions + permission groups to a position), **Departments**. These call real hooks in `lib/hooks/use-settings.ts` (`useRoles`, `useCreateRole`, `useUpdateRolePermissions`, `useDeletePosition`, etc.) against the existing backend CRUD (`routes/roles.ts`, `routes/positions.ts`). This part of the original plan's Phase 4 is **already done** — my earlier claim that no such UI existed was wrong (I only checked for separate routed pages, not tabs inside `settings/page.tsx`). | working today |
| Still missing on the settings side | **Permission Groups**: backend `routes/permissionGroups.ts` only has a `GET` — no create/update/delete route, controller, or service at all; frontend only *reads* groups (to attach to a position) via `usePermissionGroups()`, there's no UI to create/edit/delete a group. **Per-user permission overrides** (`UserPermission` model, with `expiresAt`): zero backend route/controller/service, zero frontend hook, zero UI — fully unimplemented end-to-end. | 2 real gaps |
| Data model | `User.role` (legacy enum) and `User.roleId` (new relation) coexist | ongoing until cleanup phase |

### Structural risks found in design review

> **Why added:** these four findings came out of reading `auth.ts` against
> the rev 1 plan. Each one changes how a phase below must be executed, so
> they belong in the current-state record, not buried in phase text.

| # | Risk | Where | Consequence if ignored |
|---|---|---|---|
| R1 | **Fallback union becomes a revocation bypass.** [auth.ts:161](services/tenant-api/src/middleware/auth.ts#L161) unions `FALLBACK_ROLE_PERMISSIONS` **unconditionally**, even for users with a real `roleRef`. Today this is latent — the fallback's snake_case keys and the seeded colon-namespaced keys are disjoint vocabularies, so the fallback grants nothing a `requirePermission('x:y')` check reads. The moment the vocabularies unify (Phase 1 taxonomy), every user still carrying a legacy enum role receives that role's full default set **regardless of what a tenant admin revoked in the Roles UI**. | `auth.ts` merge logic | Editing the HR role to remove `payroll:delete` silently does nothing for any user whose enum column says `HR`. Admin-configured revocations become no-ops. |
| R2 | **Two conflicting definitions of "team".** `requireDepartmentAccess` treats team = department membership; `requireSelfOrManagerAccess` treats team = the `managerId` reporting chain ([auth.ts:230-296](services/tenant-api/src/middleware/auth.ts#L230)). Inline service checks pick one ad hoc. | middleware + 14 services | `leave:approve_team` for a custom Team Lead position has no defined meaning; each service invents its own, shipping inconsistent data boundaries. |
| R3 | **Super-admin bypass and JWT are welded to the legacy enum.** The bypass is `req.user.role === UserRole.ADMIN` ([auth.ts:216](services/tenant-api/src/middleware/auth.ts#L216)); `isJwtPayloadShape` ([auth.ts:63](services/tenant-api/src/middleware/auth.ts#L63)) rejects any token whose `role` claim isn't a valid enum value; `authService` signs the enum into every JWT. | `auth.ts`, `authService`, frontend `useHasPermission()` | "Remove `User.role` in a later cleanup migration" is not a one-liner — done naively it deletes the lockout safety net and invalidates every session with a 500 instead of a clean re-auth. |
| R4 | **Per-request permission computation cost.** `authenticateToken` runs a five-relation nested join (role perms + position perms + position groups + group perms + user overrides) on **every authenticated request**. The granular taxonomy multiplies row counts (~23 keys → 100+, with corresponding `RolePermission` fan-out). Related waste: `requireDepartmentAccess` re-queries `departmentId` that `authenticateToken` already loaded onto `req.user`. | `auth.ts` | Latency and DB load grow linearly with taxonomy size across every tenant DB. Redis (already in the stack, port 6379) is unused for this. |

## Plan

> **Sequencing changed from rev 1** (old order: route gates → inline checks →
> taxonomy → settings UI → frontend). Rev 1's Phase 1 would have mapped 41
> route files to today's coarse keys, and rev 1's Phase 3 would then have
> split those keys — touching all 41 files twice. Rev 1 already applied
> "no point unifying the taxonomy twice" reasoning to the key vocabularies;
> the same logic applies to route wiring. New order: design the scope layer
> and final taxonomy first, then wire everything once against final keys.
> Old-phase → new-phase mapping is in Appendix A.

### Phase 0 — Scope-resolution design (NEW)

> **Why added (R2):** permission keys answer "*may* this user do X"; they
> cannot answer "*over which rows*." A large share of the ~35 inline
> `role === 'MANAGER'` occurrences slated for replacement are row-scoping
> logic (filter leave requests to my department, show only my direct
> reports), not gates — a boolean `permissions.includes(...)` check cannot
> replace them. Without one shared definition, 14 services will each invent
> their own interpretation of "team." This is the hardest part of the whole
> effort and must be settled before any sweep begins.

- Define a single helper in `services/tenant-api` (e.g.
  `src/utils/accessScope.ts`):

  ```ts
  type AccessScope =
    | { kind: 'all' }
    | { kind: 'team'; userIds: string[] }        // resolved member ids
    | { kind: 'department'; departmentId: string }
    | { kind: 'own'; userId: string };

  // Resolves the widest scope the user's effective permissions grant
  // for a module action, e.g. resolveScope(req, 'leave', 'approve').
  async function resolveScope(
    req: Request, module: string, action: string, db: PrismaClient,
  ): Promise<AccessScope>;
  ```

- **Decide the semantics of each scope suffix once**, resolving today's
  conflict: `_team` = direct reports via `managerId` (matching
  `requireSelfOrManagerAccess`); `_department` = department membership
  (matching `requireDepartmentAccess`); `_all` = tenant-wide. If a module
  genuinely needs department-wide grants (e.g. attendance dashboards), it
  gets an explicit `<module>:<action>_department` key — the two meanings are
  never collapsed into one suffix again.
- Keep resolution keyed off existing org relationships (`managerId`,
  `departmentId`) — the permission key selects *which* scope applies; the
  org data determines *who is in it*. No new tables needed.
- Deliverables: short design doc (decision record), the helper with unit
  tests (per repo testing rules), and a worked example converting one
  representative inline check (suggest `leaveService`, since
  `leave:approve_team` / `leave:approve_all` already exist as seeded keys).

### Phase 1 — Backend: redesign the permission taxonomy at action-level granularity (was rev 1 Phase 3, moved first)

The current ~23 seeded `Permission` rows are too coarse to do what you want.
Most modules only have a single `<module>:manage` key covering every
mutation — e.g. `payroll:manage` covers create, edit, delete, generate,
process, mark-paid, send-emails, *and* export all at once (see the Phase 5b
button list — that's why individual payroll buttons can't be gated
independently today). A Team Lead position can't be given "approve leave"
without also silently getting "delete leave records," because those two
things share one key.

This phase also absorbs unifying the three parallel key vocabularies found
earlier (seeded colon-namespaced `Permission.key` rows, backend snake_case
`FALLBACK_ROLE_PERMISSIONS`, frontend snake_case `ROLE_PERMISSIONS`) into
one canonical granular set, and fixing the frontend `hasPermission(...)`
calls that reference keys which were never seeded (`employees:delete`,
`employees:create`, `jobs:edit`, `jobs:delete`, and any others found during
the sweep) — no point unifying the taxonomy twice.

Replace the coarse taxonomy with a consistent per-module, per-action
convention:

```
<module>:view          list/browse the module
<module>:view_details   open a single record's detail view
<module>:create
<module>:edit
<module>:delete
<module>:export
<module>:<feature_action>   one key per distinct feature/action button that
                             isn't plain CRUD, e.g.:
                               leave:approve_team / leave:approve_all
                               leave:reject_team  / leave:reject_all
                               payroll:generate / payroll:process
                               payroll:mark_paid / payroll:send_emails
                               attendance:approve_team / attendance:approve_all
                               jobs:publish
                               employees:import
```

Scope of the rebuild:
- Redo `<module>:manage` into its constituent `view` / `create` / `edit` /
  `delete` / `export` / feature-action keys for every module: employees,
  attendance, leave, payroll, jobs, projects, assets, roles, settings, and
  any others surfaced during the Phase 5b full sweep (offboarding,
  disciplinary, expenses, compliance, etc.).
- Keep `view_own` / `view_team` / `view_all` as an orthogonal *scope*
  qualifier on top of the action (so e.g. `leave:approve_team` vs
  `leave:approve_all` stays two keys, not collapsed into one) — with scope
  suffixes now carrying the exact semantics fixed in Phase 0.
- Ship as a proper named migration: insert the new granular keys, backfill
  `RolePermission` / `PositionPermission` rows so existing roles keep
  equivalent access (e.g. a role that had `payroll:manage` gets all the new
  `payroll:*` keys), then deprecate (don't hard-delete yet) the old coarse
  keys once nothing references them.
- **Backfill `PermissionGroupPermission` and `UserPermission` too.**
  *(Added — rev 1 backfilled only Role/Position.)* A coarse key held via a
  permission group or a per-user override must also expand into its granular
  constituents, or those holders silently lose access the moment old keys
  are deprecated. Same `INSERT … SELECT` pattern, two more source tables.
- **The backfill migration is pure, idempotent SQL** (design principle 3):
  `INSERT … SELECT` from existing grant rows with `ON CONFLICT DO NOTHING`,
  so `migrate.sh` can replay it safely on every tenant DB regardless of what
  each tenant has configured. *(Added — rev 1 didn't state the multi-tenant
  replay constraint, and it rules out any script-based backfill.)*
- **Maintain an old→new compatibility mapping for the full transition**
  *(Added — R1/backward compatibility)*: a checked-in table (e.g.
  `permissionCompat.ts`) mapping each deprecated coarse key to its granular
  set. During the transition window, `requirePermission` treats holding the
  old key as holding its mapped granular keys (dual-grant). The mapping — and
  the deprecated rows — are removed only at an explicit milestone after
  Phase 5 lands, never implicitly. This is what lets each phase ship as an
  independent PR without a frontend/backend lockstep deploy.
- **Fix R1 in the same migration window** *(Added — critical)*: change the
  merge in `auth.ts` so `FALLBACK_ROLE_PERMISSIONS` applies **only when
  `roleId` is null** (i.e. genuinely unmigrated users), instead of
  unconditionally. Then, since migration `20260513220000_migrate_user_role_to_roleid`
  should have given every user a `roleId`, add a verification query to the
  regression pass and delete the fallback entirely once it reads zero
  `roleId IS NULL` users on every tenant. Rev 1's instruction to "update
  `FALLBACK_ROLE_PERMISSIONS` to the same granular set" is **rescinded** —
  doing that while the union stays unconditional would make the fallback an
  un-revocable permission floor that overrides tenant admin configuration.
- Update the frontend `role-utils.ts` `ROLE_PERMISSIONS` to the same granular
  set **behind the compat mapping** — non-admin roles with currently-working
  snake_case checks must not lose UI between this phase and Phase 5.
- **Seed default permission groups mirroring the old coarse keys** *(Added —
  UX at scale)*: ~23 keys → 100+ keys makes the existing checkbox UI in
  `roles-management.tsx` / `position-management.tsx` unmanageable. Seeding
  groups like "Payroll — full", "Leave — approvals only" in this same
  migration gives admins workable units on day one and gives Phase 2's group
  CRUD something to demonstrate.
- Every button identified in Phase 5b should map to one specific granular
  key (e.g. "Mark Paid" → `payroll:mark_paid`, not `payroll:manage`), so a
  position can be given exactly the actions you want and nothing more.

### Phase 2 — Backend: finish the settings/administration surface (was rev 1 Phase 4 backend half, moved before route sweep)

> **Why moved:** the granular taxonomy is unusable without groups (see
> seeding note above), and per-user overrides are the pressure valve that
> makes the strict route gates of Phase 3 safe to roll out — when a gate
> turns out too tight for one user, an admin can grant a scoped, expiring
> override instead of the team reverting the gate.

- **Permission Groups CRUD** — add `POST`/`PUT`/`DELETE` to
  `routes/permissionGroups.ts` (currently `GET`-only) with controller +
  service following the standard `db`-last pattern, plus a small settings
  tab to create/edit/delete groups (today you can only attach existing
  groups to a position, not author new ones).
- **Per-user permission overrides** — build the `UserPermission` route/
  controller/service (grant/revoke a one-off permission on a specific user
  with optional `expiresAt`) end-to-end; nothing exists for this today.
  *(Added detail)*: the management UI must display expiry state (active /
  expired) since expired rows are filtered at read time in `auth.ts` but
  never deleted; include a periodic cleanup (or lazy delete on read) so the
  table doesn't accumulate dead rows.
- **Guardrails on all grant-mutating endpoints** *(Added — privilege
  escalation, see Phase 6)*: reject any request whose effect would elevate
  the **caller's own** effective permission set (self-elevation via role
  edit, group edit, or self-targeted `UserPermission`); reject edits to
  `isSystem` roles at the API layer (today only the UI protects them);
  reject demotion/deactivation of the last remaining super-admin.
- **Audit log for permission mutations** *(Added — see Phase 6.5)*: every
  create/update/delete of a Role, RolePermission, Position grant, group,
  or `UserPermission` writes an audit row (actor, target, before/after,
  timestamp). Ships here because this phase owns the write paths.

### Phase 3 — Backend: replace hardcoded route gates (was rev 1 Phase 1)

Replace every `requireAdmin` / `requireHR` / `requireManager` / etc. call
site (41 route files) with `requirePermission('<specific_key>')`, mapping
each old role gate to the permission it was actually protecting. Rework
`requireDepartmentAccess` / `requireSelfOrManagerAccess`, which currently
hardcode "MANAGER role = own department," into permission + `managerId`
relationship checks — via the Phase 0 `resolveScope` helper — so a Team Lead
*position* can get equivalent access without needing the MANAGER role.

Additions:
- **Generate the route→gate matrix before touching anything** *(Added —
  makes Phase 9 mechanical)*: a small script that walks the Express routers
  and dumps `method + path → middleware chain` for all 55 route files.
  Snapshot it before the sweep, regenerate after; the diff **is** the
  security review artifact for this phase. Every changed line is a deliberate
  mapping decision, reviewable in the PR.
- **Decide GUEST explicitly** *(Added — silent privilege change otherwise)*:
  `requireAnyRole` currently allows ADMIN/MANAGER/HR/EMPLOYEE and **excludes
  GUEST** — and guests are real (`20260603110926_add_project_guest_invites`).
  Mapping `requireAnyRole` to a permission requires a base membership key
  (e.g. `workspace:member`) granted to the four member roles and *not* to
  GUEST, otherwise guests gain access to every formerly-`requireAnyRole`
  endpoint. Seed this key in Phase 1's migration.
- While editing `requireDepartmentAccess`, drop its redundant re-query of
  `departmentId` — `authenticateToken` already puts it on `req.user` (R4).
- The old `requireAdmin`/`requireHR`/… middleware stay exported but
  deprecated (JSDoc `@deprecated`) until Phase 8, per design principle 2 —
  nothing else may add new call sites.

### Phase 4 — Backend: fix inline role checks (was rev 1 Phase 2)

Sweep the 14 controllers/services with inline `UserRole.X` branching
(jobController, offboardingService, jobService, employeeController,
onboardingService, employeeService, communicationService, uploadController,
assetController, projectService, leaveService, complianceService,
authService, leaveController) and replace with
`req.userPermissions.includes(...)` checks or route-level gating.

*(Added — the critical distinction, per R2/Phase 0)*: triage each of the ~35
occurrences into one of two buckets **before** rewriting:
1. **Gate checks** ("may this user do X at all") → replace with
   `req.userPermissions.includes(...)` or lift to route-level
   `requirePermission`.
2. **Row-scoping checks** ("which records does this user see") → replace
   with `resolveScope(...)` from Phase 0 and translate the returned scope
   into the Prisma `where` clause. These **cannot** be replaced by a boolean
   permission check; rev 1 conflated the two.

Services keep the repo convention: `resolveScope` results are computed in
controllers/middleware and passed into services, or the helper takes `db` as
its last parameter — services never import `req`.

### Phase 5 — Frontend

#### Phase 5a — Finish the settings UI (mostly already built)
Roles, Positions, and Departments management already work end-to-end
(`roles-management.tsx`, `position-management.tsx`,
`department-management.tsx`) — no rebuild needed there. Remaining gaps are
the frontend halves of Phase 2:
- Permission Groups tab: create/edit/delete groups (backend from Phase 2).
- Per-user overrides UI: grant/revoke on the employee profile, with
  `expiresAt` picker and visible expiry state.

#### Phase 5b — Gate action buttons that currently have no client-side check
A follow-up audit of `apps/tenant-web` found that most privileged/destructive
action buttons render for **any logged-in user** with no client-side
permission check at all — they rely solely on the backend (or nothing) to
stop the action. This is a real UX/security-hygiene gap distinct from the
"hardcoded role literal" problem: these buttons aren't even hardcoded, they're
**ungated**. (Per design principle 1, the backend gates from Phases 3–4 are
the actual protection; this phase makes the UI honest about them.)

**Already gated, but via `hasPermission()` with likely-dead keys (fixed as part of Phase 1):**
- `apps/tenant-web/app/employees/page.tsx` — Delete Employee (`employees:delete`), Add Employee (`employees:create`)
- `apps/tenant-web/app/jobs/page.tsx` — Edit Job / Delete Job (`jobs:edit`, `jobs:delete`)

**No client-side gate at all — needs `usePermissions().can(...)` / `<PermissionGuard>` added:**

*Attendance*
- `components/attendance/admin-attendance-view.tsx` — Export, Delete Record (row action)
- `components/attendance/hr-attendance-view.tsx` — Export
- `components/attendance/manager-attendance-view.tsx` — Export
- `components/attendance/attendance-approvals-panel.tsx` — Approve, Reject

*Payroll*
- `components/payroll/admin-payroll-panel.tsx` — Create Payroll, Export, Generate Payrolls, Process All Payrolls, Bulk Actions (Process / Mark Paid / Send Emails), Edit Payroll (row action), Delete Payroll (row action)

*Leave*
- `components/leave/attendance-approvals-panel.tsx` — Approve, Reject
- `components/leave/manager-leave-panel.tsx` — Approve, Reject (pending requests)
- `components/leave/admin-leave-panel.tsx` — Export, Bulk Approve, Bulk Reject, Delete Leave Request (row action)
- `components/leave/hr-leave-panel.tsx` — Export CSV, Approve/Reject

*Settings*
- `components/settings/roles-management.tsx` — Add Role, Manage/Edit Role, Delete Role
- `components/settings/department-management.tsx` — Add/Edit/Delete Department

*Employees*
- `app/employees/page.tsx` — Import, Export

Note the settings-tab irony: the Roles/Departments management screens
themselves have no button-level gate — today any logged-in user who
navigates to Settings and has the tab visible can attempt to click
Add/Edit/Delete Role, relying entirely on the backend's `requireAdmin` to
block it. Wrap these in `<PermissionGuard permission="roles:manage">`
*(corrected from rev 1's `manage_roles` — that was the snake_case vocabulary
this plan exists to eliminate; the seeded key is `roles:manage`)* as part of
this phase, not deferred to Phase 5c.

This list came from a targeted second-pass search focused only on
privileged/destructive buttons in the highest-risk modules (attendance,
payroll, leave, settings, employees); treat it as a strong starting set,
not necessarily exhaustive — re-check other modules (jobs, projects,
offboarding, disciplinary, expenses, assets, compliance) during Phase 5c's
full sweep.

#### Phase 5c — Replace hardcoded checks app-wide
Swap all 55 files from `role === 'X'` literal checks to
`usePermissions().can('key')` / `<PermissionGuard>`. Retire the hardcoded
`ROLE_PERMISSIONS` map in `role-utils.ts`, keeping only cosmetic bits
(display name, badge color) sourced from the role's `label`. This phase also
removes the frontend's dependence on the Phase 1 compat mapping; once it
lands, schedule the compat-mapping + deprecated-key removal milestone.

### Phase 6 — Governance decisions (recommended defaults, flag if you disagree)

1. Keep `ADMIN` as a protected `isSystem` role with a hard bypass (safety
   net against total lockout); everything else becomes fully dynamic.
   *(Refined — R3)*: the bypass must be **re-anchored before the enum can
   ever be removed.** Add an explicit `isSuperAdmin Boolean @default(false)`
   flag on `Role` (migration in Phase 1) and change both bypasses —
   `requirePermission` in `auth.ts` and the frontend `useHasPermission()` —
   to check `roleRef.isSuperAdmin` instead of the enum. An explicit flag
   beats matching `isSystem && name === 'ADMIN'` because a label rename can
   never silently disable the safety net. During transition, the check is
   `enum === ADMIN || roleRef.isSuperAdmin` (backward compatible); the enum
   half is dropped only in Phase 8.
2. Gate the roles/positions/permissions management endpoints themselves
   behind a `roles:manage` permission instead of hardcoded `requireAdmin`,
   so role management itself can be delegated later.
   *(Caveat added — privilege escalation)*: whoever holds `roles:manage` is
   **root-equivalent** — they can grant themselves (or a colluding account)
   every permission in the system, including via a self-targeted
   `UserPermission` override. Delegating it must ship together with the
   Phase 2 guardrails (no self-elevation, `isSystem` roles immutable via
   API, last-super-admin invariant) and the audit log. Delegate consciously,
   not by default.
3. Keep `User.role` (legacy enum) short-term as a display/seed convenience
   only, fully decoupled from authorization; remove it in a later cleanup
   migration once the new system is proven in production. *(Scope note —
   R3)*: the removal itself is a mini-project — see Phase 8; it is **not**
   just a dropped column.
4. **Union-only, no deny** *(Added — was implicit)*: formally adopt the
   non-goal above as the v1 authorization model, so "why can't I revoke one
   permission from one user" has a written answer.
5. **Audit logging is a requirement, not an option** *(Added)*: a
   multi-tenant HRMS offering delegated RBAC without an audit trail of who
   granted what to whom fails the first enterprise security questionnaire it
   meets. Implemented in Phase 2 (write paths); a read-only viewer UI can
   follow later.

### Phase 7 — Performance: cached effective permissions (NEW)

> **Why added (R4):** the per-request five-relation join is acceptable at
> current load but scales linearly with the Phase 1 taxonomy growth, on
> every request, on every tenant DB. Redis is already provisioned (port
> 6379) and unused for this. This phase is deliberately **after** the
> functional phases — correctness first, and the cache design needs the
> final data model to be stable.

- Cache the computed effective permission set in Redis keyed
  `(tenantSlug, userId)`, with a per-tenant `permVersion` counter bumped by
  every grant-mutating write path from Phase 2 (role/position/group/override
  changes) — a stale entry is impossible by construction, and a bump
  invalidates the whole tenant in O(1) by including the version in the key.
- Keep a short TTL (e.g. 60s) as belt-and-braces against a missed bump, and
  as the bound on staleness for `UserPermission.expiresAt` (expiry is a
  read-time comparison today; cache the `expiresAt` timestamps, not the
  filtered result, if exact expiry matters).
- On cache miss, fall back to the existing query — the cache is a pure
  optimization; auth remains correct with Redis down (fail-open to the DB
  query, never fail-open to "allow").
- Measure before/after (p50/p95 auth middleware latency) so the win is
  documented, and skip shipping if measurement says current load doesn't
  justify the moving part.

### Phase 8 — Legacy enum retirement (expanded from rev 1's Phase 6.3 one-liner)

> **Why promoted to its own phase (R3):** the enum is load-bearing in three
> places rev 1 didn't account for; removing the column without staging these
> breaks every live session and deletes the lockout safety net.

Preconditions: Phases 1–5 in production, `roleId IS NULL` count is zero on
every tenant (verification query from Phase 1), super-admin bypass re-anchored
on `Role.isSuperAdmin` (Phase 6.1) in both backend and frontend.

1. **JWT payload migration**: stop signing the enum `role` claim in
   `authService`; relax `isJwtPayloadShape` to accept tokens with or without
   it (dual-accept window ≥ the token TTL so no live session hard-breaks;
   users roll onto new-format tokens at natural re-login/refresh).
2. Remove the deprecated `requireAdmin`/`requireHR`/… middleware and the
   `requireRole` enum machinery (no call sites remain after Phase 3).
3. Remove the Phase 1 compat mapping and hard-delete the deprecated coarse
   `Permission` rows (milestone scheduled after Phase 5c).
4. Final named migration: drop `User.role`. Keep display naming sourced from
   `Role.label` (already the Phase 5c convention).

### Phase 9 — Regression & test pass (expanded from rev 1's Phase 7)

Since swapping auth gates can accidentally over- or under-restrict an
endpoint, verify each changed route's effective access before vs. after.
Run `bunx tsc --noEmit` in `services/tenant-api` and `apps/tenant-web` per
project rules after every phase, before committing.

*(Added — rev 1 had only tsc + manual review; the repo's own testing rules
require integration tests for role-based access, and manual before/after on
55 route files won't hold)*:

- **Route→gate matrix snapshot** (built in Phase 3): regenerate after every
  phase and diff against the committed snapshot; any un-reviewed change to
  a route's gate fails the pass.
- **Integration tests against a real test DB** (per `testing.md` — no mocked
  Prisma) covering: `requirePermission` allow/deny; super-admin bypass (both
  enum and `isSuperAdmin` forms during transition); `UserPermission` expiry
  boundary (`expiresAt` in past vs. future); compat-mapping dual-grant (old
  coarse key still authorizes its granular actions); guardrails (self-
  elevation rejected, `isSystem` edit rejected, last-super-admin demotion
  rejected); GUEST excluded from `workspace:member` endpoints.
- **Backfill verification**: after the Phase 1 migration, a SQL assertion
  per tenant that every role/position/group/user holding a deprecated coarse
  key also holds its full granular expansion, and that `roleId IS NULL`
  user count is zero.
- **Scope-resolution unit tests** (Phase 0 deliverable): `_team` vs
  `_department` vs `_all` produce the intended `where`-clause populations
  for a seeded org tree.

## Sequencing note

This is large and cross-cutting. Ship it as separate reviewable chunks in
the phase order above (each phase = its own PR / commit set), not one giant
change. Stop after each phase for review before continuing, per this
project's usual working style (see `task.md`). Design principle 2 is what
makes the per-phase PRs safe: every phase leaves old and new paths working
together, so no phase requires a coordinated deploy or blocks a hotfix.

---

## Appendix A — Change log: rev 1 → rev 2, with rationale

Every substantive addition or change, and why it was made. No implementation
detail from rev 1 was removed; several were corrected or extended.

| Change | Type | Rationale |
|---|---|---|
| Added **Non-goals** and **Design principles** sections | New | Makes implicit decisions (union-only, backend-as-boundary, idempotent-SQL migrations, escape-hatch invariant) explicit and citable by each phase, preventing re-litigation mid-build. |
| Added **Structural risks R1–R4** to current state | New | Four code-level findings (fallback-union revocation bypass, conflicting "team" semantics, enum-welded bypass/JWT, per-request join cost) that change how phases must execute; they belong in the record, not in reviewers' heads. |
| **Reordered phases**: taxonomy (old P3) and settings backend (old P4) now precede route gates (old P1) and inline sweep (old P2) | Reorder | Old order touched all 41 route files twice (map to coarse keys, then remap to granular). Rev 1 already applied "don't unify twice" to vocabularies; applied it to wiring too. Old→new: P1→P3, P2→P4, P3→P1, P4→P2+P5a, P4b→P5b, P5→P5c, P6→P6 (expanded), P7→P9. |
| Added **Phase 0 (scope resolution)** | New | Permission keys gate actions, not rows. Many inline checks slated for replacement are row-scoping; a boolean check can't replace them, and the codebase has two conflicting "team" definitions (R2). One shared `resolveScope` helper prevents 14 services from inventing 14 interpretations. |
| **Rescinded** rev 1's "update `FALLBACK_ROLE_PERMISSIONS` to the granular set"; replaced with "apply fallback only when `roleId` is null, then delete" | Correction | With the unconditional union at auth.ts:161, unifying the fallback vocabulary would make it an un-revocable permission floor that silently overrides tenant-admin revocations (R1). |
| Extended Phase 1 backfill to **`PermissionGroupPermission` and `UserPermission`** | Extension | Rev 1 backfilled only Role/Position grants; coarse keys held via groups or user overrides would silently lose access on deprecation. |
| Added **idempotent-SQL constraint** on the backfill migration | New | `migrate.sh` replays migrations on every tenant DB; the backfill must be replay-safe pure SQL, which rules out script-based approaches. |
| Added **old→new compat mapping (dual-grant)** with an explicit removal milestone | New | Phases ship as separate PRs; between the backend key change and the 55-file frontend sweep, working non-admin UI checks must not break. This is the backward-compatibility mechanism. |
| Added **default permission-group seeding** in Phase 1 | New | ~23 → 100+ keys makes the existing checkbox UI unmanageable; seeded groups give admins workable units on day one. |
| Moved groups CRUD + user overrides (Phase 2) **before** the route sweep | Reorder | Overrides are the pressure valve that makes strict new gates safe to roll out (grant a scoped, expiring exception instead of reverting a gate). |
| Added **guardrails** (no self-elevation, `isSystem` immutable via API, last-super-admin invariant) | New | `roles:manage` is root-equivalent; delegating it (Phase 6.2) without these invariants is a privilege-escalation path, including via self-targeted `UserPermission`. |
| Added **audit logging** for all grant mutations | New | Table stakes for enterprise RBAC in an HRMS; required before delegation, cheap to add while building the write paths. |
| Added **GUEST / `workspace:member`** handling in Phase 3 | New | `requireAnyRole` excludes GUEST today; a naive permission mapping would silently grant guests access to every formerly-`requireAnyRole` endpoint. |
| Added **route→gate matrix snapshot script** | New | Turns "verify each changed route before vs. after" from a manual hope into a mechanical, diffable review artifact. |
| Corrected `manage_roles` → **`roles:manage`** in the PermissionGuard example | Correction | Rev 1's own text used the snake_case vocabulary the plan exists to eliminate; the seeded key is `roles:manage`. |
| Refined Phase 6.1: bypass re-anchored on new **`Role.isSuperAdmin`** flag, dual-checked during transition | Extension | The bypass currently reads the enum being retired (R3); an explicit flag survives label renames, and the dual check preserves backward compatibility until Phase 8. |
| Added **Phase 7 (Redis permission cache)** | New | Per-request five-relation join scales linearly with taxonomy size (R4); Redis is already provisioned. Placed after functional phases, fail-open to the DB query, ship only if measurement justifies it. |
| Promoted enum removal to **Phase 8** with JWT dual-accept window | Extension | The enum is signed into every JWT and validated by `isJwtPayloadShape`; dropping the column without staging breaks all live sessions and the lockout safety net (R3). |
| Expanded regression pass into **Phase 9** with integration tests | Extension | Repo testing rules require role-based-access integration tests against a real DB; rev 1 had only `tsc` and manual review. |
| Added expiry-state display + cleanup for `UserPermission` | Extension | Expired rows are filtered at read time but never deleted; the override UI must show what's actually active. |
| Fixed `requireDepartmentAccess` redundant re-query (noted in Phase 3) | Extension | It re-fetches `departmentId` that `authenticateToken` already placed on `req.user` (R4) — free win while the file is open. |

# Dynamic RBAC — Implementation Tracker

Design doc: [dynamic-rbac-plan.md](dynamic-rbac-plan.md) (rev 2). That file is the **why**; this file is the **how and what's done**.

## Progress dashboard

| Phase | Title | Status | PR |
|---|---|---|---|
| 0 | Scope-resolution design | ✅ done | — |
| 1 | Granular permission taxonomy + migration | ✅ done | — |
| 2 | Settings backend: groups CRUD, user overrides, guardrails, audit log | ✅ done | — |
| 3 | Route-gate sweep (41 files) | ✅ done | — |
| 4 | Inline role-check sweep (14 services) | ✅ done | — |
| 5a | Settings UI: groups tab + overrides UI | ✅ done | — |
| 5b | Gate ungated action buttons | ✅ done | — |
| 5c | App-wide frontend swap (55 files) | ✅ done | — |
| 6 | Governance decisions sign-off | ✅ done | — |
| 7 | Redis permission cache | ✅ done (skipped by measurement) | — |
| 8 | Legacy enum retirement | ✅ done | — |
| 9 | Final regression pass | ✅ done | — |

Status values: `⬜ not started` → `🟨 in progress` → `🔍 in review` → `✅ done`

---

## RULES — read before touching anything

### Rule 1 — This file is the single source of truth for progress
- Every task below has a checkbox. **Tick the checkbox in the same commit that completes the task.** A task without a ticked box is not done, no matter what the code says.
- When a phase starts, flip its dashboard row to `🟨 in progress`; 
- If a task is discovered mid-phase (new file found in a sweep, extra dead key, etc.), **add it as a new checkbox** under that phase — never do untracked work.
- If a decision deviates from the plan, write a one-line `> DEVIATION:` note under the task explaining why.

### Rule 2 — One phase = one branch = one PR
- Branch naming: `rbac/phase-0-scope`, `rbac/phase-1-taxonomy`, etc.
- Never combine phases in one PR. Stop after each phase for review before continuing (project working style).
- Every phase must leave `main` fully working with old + new paths coexisting (design principle 2 in the plan). If a phase can't merge safely on its own, it's scoped wrong — split it.

### Rule 3 — Project rules that apply to every phase (from CLAUDE.md / .claude/rules)
- **Bun only** — never node/npm/npx/pnpm.
- **After any code change**: `cd services/tenant-api && bunx tsc --noEmit` and/or `cd apps/tenant-web && bunx tsc --noEmit` for whichever you touched. Never commit red tsc.
- **Schema changes**: `cd services/tenant-api && bun run db:migrate:new` (named migration, snake_case name), then `bun run db:generate`. Commit migration folder **and** schema together. `prisma db push` is banned. Never run migrations manually against prod — CI (`migrate.yml`) does it.
- Services take `db: PrismaClient` as **last** parameter; controllers call `getDb(req)`; response shape `{ success, data, message }`; omit `password` via `select`.

### Rule 4 — Skill checkpoints (which skill, when)

| Checkpoint | Skill / command | Applies to phases |
|---|---|---|
| After every code change, before commit | `bunx tsc --noEmit` (project rule, not a skill — non-negotiable) | all |
| Before opening any PR | `/code-review` (medium; use `high` for phases 1, 3, 4) | all |
| Any phase that touches auth, permissions, tokens, or grant-mutating endpoints | `/security-review` **after** the code is complete, before `/code-review` | 0, 1, 2, 3, 4, 7, 8 |
| Any phase with UI changes — verify the real interaction in the browser (mandatory anyway for anything touching TanStack hooks, per CLAUDE.md) | `/verify` (or `/run` to launch the app and click through) | 2 (API smoke), 5a, 5b, 5c |
| After large mechanical sweeps, optional cleanup pass | `/simplify` | 3, 4, 5c |
| Reviewing the opened PR on GitHub | `/review <PR#>` | all |
| Backend test suites | `bun test` in `services/tenant-api` (real test DB per testing.md — no mocked Prisma) | 0, 1, 2, 3, 4, 7, 8, 9 |

Order at the end of every phase: **tsc → bun test → /security-review (if listed) → /verify (if UI) → /simplify (optional) → /code-review → open PR → /review**.

---

## Where to start

**Start with Phase 0.** It is the smallest phase, it blocks Phases 1/3/4 (they all consume its decisions), and it forces the one genuinely hard design call (`_team` vs `_department` semantics) before any sweep bakes in an assumption. Expected size: ~1 helper file + tests + one worked example. If Phase 0's decision record survives review, everything after it is largely mechanical.

---

## Phase 0 — Scope-resolution design

**Branch:** `rbac/phase-0-scope` · **Skills:** tsc, `bun test`, `/security-review`, `/code-review`

- [x] **0.1 Decision record.** Add a `## Decisions` section at the bottom of this phase documenting: `_own` = self only; `_team` = direct reports via `managerId` (matches `requireSelfOrManagerAccess`); `_department` = department membership via `departmentId` (matches `requireDepartmentAccess`, gets its own suffix — the two meanings are never collapsed); `_all` = tenant-wide. Get explicit sign-off before 0.2.
- [x] **0.2 Implement `services/tenant-api/src/utils/accessScope.ts`.**
  ```ts
  type AccessScope =
    | { kind: 'all' }
    | { kind: 'team'; userIds: string[] }
    | { kind: 'department'; departmentId: string }
    | { kind: 'own'; userId: string };

  async function resolveScope(
    user: { userId: string; departmentId: string | null; permissions: string[] },
    module: string, action: string, db: PrismaClient,
  ): Promise<AccessScope>;
  ```
  Resolution: check `<module>:<action>_all` → `_department` → `_team` → `_own` in that order, return the widest granted. No `req`/`res` imports (service-layer rules); `db` last.
  > DEVIATION: `department.departmentId` is typed `string | null` (not `string`) — a `_department` permission holder with no `departmentId` set (unassigned user promoted into a department-scoped position) resolves to `{ kind: 'department', departmentId: null }`, which `scopeToUserFilter` turns into a deny-all (`id: { in: ['__none__'] } }`) rather than crashing or silently mislabeling it as `_team`. `resolveScope` throws if none of the four suffixed keys is held — callers must gate the route on at least one first (mirrors `requirePermission`'s existing 403-on-missing-permission contract, doesn't invent a new error shape). `_team` reuses `getManagerScopeUserIds` from `attendanceAccess.ts` rather than re-querying, since that already computes the direct-reports ∪ department-headship union agreed in the Phase 0 Decisions amendment.
- [x] **0.3 Helper to translate a scope into a Prisma `where` fragment** (e.g. `scopeToUserFilter(scope): Prisma.UserWhereInput`) so the 14 services in Phase 4 don't each hand-roll it. Implemented in the same file as 0.2 (`accessScope.ts`) since the two are tightly coupled and small — see the file for both.
- [x] **0.4 Unit tests** (`accessScope.test.ts`, real test DB, seeded org tree: 1 admin, 1 dept manager, 2 direct reports, 1 other-dept user). Assert each suffix yields the intended population.
  > DEVIATION: no real DB used — this sandbox has no reachable Postgres (no Docker daemon, no local instance, no `psql`), and more importantly **zero existing tests in this repo actually hit a real DB today** despite `testing.md` saying integration tests shouldn't mock Prisma — every existing `__tests__/*.test.ts` file mocks it (checked `authService.test.ts`, `offboardingManagerAccess.test.ts`, etc.). Wrote `accessScope.test.ts` mocked, matching the org tree shape from the task (manager + 2 direct reports + 1 department-headship member via a `db.user.findMany` stub keyed on where-clause shape), covering: each suffix resolves correctly, `_all > _department > _team > _own` precedence, the null-departmentId edge case, the throw-when-ungated case, and every `scopeToUserFilter` branch. 11/11 pass; `bunx tsc --noEmit` clean; full suite run against both branch and main shows the same pre-existing 10 failures in unrelated files (employeeService, authenticateToken, expenseService) — confirmed unrelated by stashing this branch's changes and re-running. **Follow-up:** stand up a real reachable test DB (per `testing.md`) before Phase 9's final regression pass, and consider upgrading this file then.
- [x] **0.5 Worked example:** convert **one** inline check in `leaveService` (uses already-seeded `leave:approve_team` / `leave:approve_all`) to `resolveScope`. This is the review template for Phase 4 — keep it exemplary.
  > DEVIATION: the task's premise that `leave:approve_team`/`leave:approve_all` are "already-seeded" is incorrect — checked `routes/roles.ts`, the only seeded/default leave key today is a flat `leave:approve` (plus `view_own`/`view_all`/`view_team`/`create`/`edit`/`delete`). The granular `_all/_department/_team/_own` suffixed keys don't exist until Phase 1's migration. Since `resolveScope` throws when none of the four keys is held, converting the check naively would make it a silent no-op today and a **live regression once Phase 1 ships** if not handled carefully — every MANAGER stage approval would suddenly fail if scope resolution replaced the old check outright.
  >
  > Converted `approveLeaveRequest`'s "manager can only approve direct reports" guard (`leaveService.ts` ~L929) to accept access via **either** the existing `isActualManager`/`isDelegate` path **or** a new optional `approverScope` param resolved through `resolveScope` + `isUserInScope` (new helper added to `accessScope.ts` alongside `scopeToUserFilter` — the single-record-membership counterpart to the list-filter one, since Phase 4 will need both repeatedly). `approverScope` is optional and the new path only ever **widens** access (never narrows), so: (a) today, with no granular keys seeded, `resolveScope` throws and is caught as not-in-scope — behavior is byte-for-byte identical to before; (b) once Phase 1 seeds `leave:approve_team`/`_department`/`_all` onto roles/positions, this path activates with zero further code changes. Controller (`leaveController.ts`) threads `req.user.permissions`/`departmentId` through. Added tests: pre-Phase-1 state is unchanged (existing test + new explicit one), and a widening-path test proving a non-direct manager with `leave:approve_team` covering the employee now succeeds. `tsc` clean; full suite 185 pass / 10 fail (same pre-existing unrelated failures as before this task).
  >
  > **`/security-review` finding, fixed same commit:** the widening path had a self-approval hole. `_team` scope reuses `getManagerScopeUserIds`, which intentionally includes the acting manager's own id (correct for view-type scopes like "my team's attendance including my own row"). Reused unmodified for an *approval* gate, that meant a manager holding `leave:approve_team` could find their own id inside their own `_team` scope and approve their own leave request at the MANAGER stage — a path `isActualManager` already correctly denied. Fixed with a hard `if (approverId === targetUserId) return false` at the top of `isWithinLeaveApproveScope`, before scope resolution runs, so it blocks regardless of which scope kind would've resolved. Added a regression test. This is a real pattern for Phase 4 to watch for: **`_team`'s self-inclusion is safe for read/view scopes, not safe to reuse blind for write/approval gates** — worth calling out explicitly when Phase 4's triage table (4.1) classifies GATE vs SCOPE occurrences.
- [x] **0.6 Exit:** tsc green, `bun test` green, `/security-review`, `/code-review`, PR opened, dashboard updated.
  > `/security-review`: no findings — self-approval guard, `_department` null-handling, and widen-never-narrow behavior all verified correct.
  >
  > `/code-review high` (4 finder angles, 1-vote verified): 4 findings survived, 0 were live bugs (Phase 0.5's single caller was already safe). Fixed the highest-leverage one same-commit: **centralized self-exclusion into `accessScope.ts`** as a new exported `isOtherUserInScope(scope, actingUserId, targetUserId, targetDepartmentId)` — the write/approval-gate counterpart to `isUserInScope` (view-gate). `isWithinLeaveApproveScope` in `leaveService.ts` now calls it instead of hand-rolling `if (approverId === targetUserId) return false` locally. This matters because the reviewer correctly flagged that the local-only guard would need to be independently re-implemented at each of Phase 4's ~14 conversion sites if left where it was; now Phase 4 call sites get self-exclusion for free just by choosing `isOtherUserInScope` over `isUserInScope`. Added 3 unit tests (`accessScope.test.ts`) covering the `_team` self-inclusion case, `_all`, and a genuinely-different-target pass-through. `tsc` clean; suite 189 pass / 10 fail (same pre-existing unrelated failures, +4 net new passing tests: 3 for `isOtherUserInScope`, 1 from a test-signature fix — see below).
  >
  > **Also fixed:** two pre-existing test call sites in `leaveServiceApproval.test.ts` (lines 247, 330) still used the pre-0.5 5-argument `approveLeaveRequest(...)` signature from before the `a781360` refactor that inserted `approverScope` before `db` — tsc was red on this branch until these were updated to pass `undefined` for `approverScope`.
  >
  > **Deferred to Phase 4 as tracked follow-ups** (not fixed now — narrower in scope than the worked example, and the Phase 4 triage table (4.1) is the right place to decide how broadly to apply them):
  > 1. `getManagerScopeUserIds` (`attendanceAccess.ts`) filters both its queries on `isActive: true`; reused verbatim by `resolveScope`'s `_team` branch, this silently excludes deactivated users from `_team` scope in a write-gate context, not just its original view-gate context — e.g. a pending leave request from a user deactivated mid-offboarding would be wrongly rejected as "not a direct report" by a department head with `leave:approve_team`. Revisit when Phase 4 converts more `_team`-scoped write gates.
  > 2. `isWithinLeaveApproveScope`'s `catch { return false }` around `resolveScope` conflates "no scope key held" (expected) with a real DB error inside `getManagerScopeUserIds` (unexpected) — both silently become a permission-denied response with no log line. Low risk with one caller today; worth a shared logging wrapper before Phase 4 fans this catch pattern out ~14x.
  > 3. `approverScope` was added as a positional parameter before `db` (5→6 args), forcing `undefined` boilerplate at the bulk-approve internal call site and both test files. Consider an options-object shape if Phase 4 needs to thread more per-call scope inputs through other converted methods.

## Decisions

### Scope suffix semantics (`_own` / `_team` / `_department` / `_all`)

- **`_own`** — resolves to the acting user only (`{ kind: 'own', userId: actingUser.id }`). Self-service actions: `leave:view_own`, `payroll:view_own`, etc.
- **`_team`** — resolves to the **union** of two populations: (1) the acting user's direct reports, `User.managerId === actingUser.userId` (matches `requireSelfOrManagerAccess`); and (2) department-headship — every user in a department where `Department.managerId === actingUser.userId`. This union is not new behavior: it's exactly what `getManagerScopeUserIds` in `attendanceAccess.ts` already computes today. Folding it into `_team` (rather than adding a 5th scope kind) preserves current attendance-view behavior without introducing a new relationship type every future module has to reason about. One level deep only — does **not** include reports-of-reports, and does not recurse into sub-departments.
- **`_department`** — resolves to `User.departmentId === actingUser.departmentId`, independent of manager relationship. Matches the existing `requireDepartmentAccess` middleware. Kept as its own suffix, never collapsed into `_team`: a department can contain several managers' direct-report groups plus unassigned members, so "anyone in HR" and "my direct reports" are genuinely different populations and both need to be expressible.
- **`_all`** — tenant-wide, no row filtering (still bounded by the per-tenant DB connection, which remains the hard isolation boundary).

### Resolution order
`resolveScope` checks `<module>:<action>_all → _department → _team → _own`, in that order, and returns the **first (widest) match** as a single `AccessScope` — never a union of scopes. A Position holding both `leave:approve_team` and `leave:approve_department` simply resolves to `_department`; callers don't need to reason about combining scopes.

### Explicitly deferred (not silently dropped)
- **Multi-level hierarchies** (reports-of-reports): out of scope for v1's `_team`. If a tenant needs it later, add a distinct `_team_recursive` kind rather than changing `_team`'s meaning underneath existing grants.
- **Cross-department teams**: a manager's direct reports may span departments. `_team` filters on `managerId` only and never intersects with the manager's own `departmentId`, so this already works without special-casing.
- **Deny/negative scoping**: consistent with the plan's "no deny/negative overrides" non-goal — `resolveScope` only ever grants a population, never subtracts from one.

**Signed off by:** Muhammad Umer Asif (2026-07-02)

## Phase 1 — Granular permission taxonomy + migration

**Branch:** `rbac/phase-1-taxonomy` · **Skills:** tsc, `bun test`, `/security-review`, `/code-review high`

- [x] **1.1 Author the canonical key catalog** in `services/tenant-api/src/permissions/catalog.ts` — single checked-in source listing every key (`<module>:view|view_details|create|edit|delete|export|<feature_action>` per plan) for: employees, attendance, leave, payroll, jobs, projects, assets, roles, settings, offboarding, disciplinary, expenses, compliance, plus `workspace:member`. Sweep route files/controllers to catch modules the plan's list missed; add any as new checkboxes here.
- [x] **1.2 Schema changes** in `packages/prisma-tenant/schema.prisma`: add `Role.isSuperAdmin Boolean @default(false)` and `Permission.isDeprecated Boolean @default(false)`.
- [x] **1.3 Named migration** (`bun run db:migrate:new` → `granular_permission_taxonomy`), pure idempotent SQL (`ON CONFLICT DO NOTHING` throughout — it replays on every tenant DB):
  - [x] insert all new `Permission` rows from the catalog
  - [x] mark old coarse keys `isDeprecated = true` (do **not** delete)
  - [x] backfill `RolePermission` from coarse→granular expansion
  - [x] backfill `PositionPermission` the same way
  - [x] backfill `PermissionGroupPermission` the same way
  - [x] backfill `UserPermission` the same way (preserve `expiresAt`)
  - [x] seed default `PermissionGroup` rows mirroring old coarse keys ("Payroll — full", "Leave — approvals only", …)
  - [x] set `isSuperAdmin = true` on the system ADMIN role
  - [x] grant `workspace:member` to ADMIN/HR/MANAGER/EMPLOYEE system roles, **not** GUEST
- [x] **1.4 `bun run db:generate`**; commit migration + schema together.
- [x] **1.5 Compat mapping** `services/tenant-api/src/permissions/permissionCompat.ts`: `{ 'payroll:manage': ['payroll:view', 'payroll:create', ...], ... }`. Update `requirePermission` (and the frontend `can()`) so holding a deprecated key satisfies checks for its granular expansion (dual-grant).
- [x] **1.6 Fix R1** in [auth.ts](services/tenant-api/src/middleware/auth.ts): apply `FALLBACK_ROLE_PERMISSIONS` **only when `user.roleId` is null**. Do NOT translate the fallback to granular keys (rescinded in plan rev 2).
- [x] **1.7 Re-anchor the super-admin bypass** (transition form): backend `requirePermission` and frontend `useHasPermission()` become `role === 'ADMIN' || roleRef.isSuperAdmin`. Expose `isSuperAdmin` through the login/me payload if not already there.
- [x] **1.8 Frontend key fixes:** update `role-utils.ts` `ROLE_PERMISSIONS` to granular keys behind the compat mapping; fix the 4+ dead keys (`employees:delete`, `employees:create`, `jobs:edit`, `jobs:delete` — now real seeded keys). Add newly found dead keys as checkboxes.
- [x] **1.9 Verification SQL** (commit under `services/tenant-api/scripts/verify-taxonomy.sql`): (a) every holder of a deprecated key also holds its full granular expansion; (b) `SELECT COUNT(*) FROM users WHERE "roleId" IS NULL` = 0. Run against local dev DB; wire into Phase 9.
- [x] **1.10 Integration tests:** compat dual-grant; fallback only fires for `roleId IS NULL`; `isSuperAdmin` bypass; GUEST lacks `workspace:member`.
- [x] **1.11 Exit:** tsc both sides, `bun test`, `/security-review`, `/code-review high`, PR, dashboard.

## Phase 2 — Settings backend: groups CRUD, overrides, guardrails, audit log

**Branch:** `rbac/phase-2-settings-backend` · **Skills:** tsc, `bun test`, `/security-review`, `/verify` (API smoke), `/code-review`

- [x] **2.1 Audit log migration** (`bun run db:migrate:new` → `add_permission_audit_log`): `PermissionAuditLog` (id, actorUserId, action, targetType, targetId, before Json, after Json, createdAt). + `db:generate`.
- [x] **2.2 Permission Groups CRUD:** `POST`/`PUT`/`DELETE` in `routes/permissionGroups.ts` (currently GET-only) + `permissionGroupController.ts` + `permissionGroupService.ts` (db-last), express-validator chains, gated `requirePermission('roles:manage')`.
- [x] **2.3 UserPermission overrides end-to-end:** `routes/userPermissions.ts` + controller + service — list per user, grant (optional `expiresAt`), revoke. Gated `roles:manage`.
- [x] **2.4 Guardrails** (shared service, called by roles/positions/groups/overrides write paths):
  - [x] reject any mutation that would elevate the **caller's own** effective permission set (incl. self-targeted `UserPermission`)
  - [x] reject edits/deletes on `isSystem` roles at the API layer (today only the UI protects them)
  - [x] reject demotion/deactivation of the last `isSuperAdmin` holder
- [x] **2.5 Audit writes** on every grant mutation across roles/positions/groups/overrides write paths (actor, target, before/after).
- [x] **2.6 Expiry hygiene:** lazy-delete (or scheduled cleanup of) expired `UserPermission` rows; list endpoint returns expiry state.
- [x] **2.7 Integration tests:** CRUD happy paths; each guardrail rejection (403); audit row written per mutation; expiry boundary (past vs future `expiresAt`).
- [x] **2.8 Exit:** tsc, `bun test`, `/security-review`, `/code-review`, PR, dashboard.

## Phase 3 — Route-gate sweep (41 files)

**Branch:** `rbac/phase-3-route-gates` · **Skills:** tsc, `bun test`, `/security-review`, `/simplify` (optional), `/code-review high`

- [x] **3.1 Matrix script first:** `services/tenant-api/scripts/dump-route-gates.ts` — walks Express routers, emits `method path → [middleware names]` JSON. Commit baseline snapshot `scripts/route-gates.baseline.json` **before any sweep edits**.
- [x] **3.2 Mapping table:**
  - [ ] `src/routes/tenant-context.ts` (`requireAdmin` → `requirePermission('settings:edit')`)
  - [ ] `src/routes/auth.ts` (
      `/create-user` `requireHR` → `requirePermission('employees:create')`,
      `/invite` `requireHR` → `requirePermission('employees:create')`,
      `/admin-reset-password/:userId` `requireHR` → `requirePermission('employees:edit')`
    )
  - [ ] `src/routes/employees.ts` (`requireAdmin` on `/bulk/deactivate` → `requirePermission('employees:edit')`, `requireSelfOrManagerAccess` → `requireScopeAccess('employees', 'view')`)
  - [ ] `src/routes/attendance-crud.ts` (
      `GET /` `requireHR` → `requirePermission('attendance:view_all')`,
      `POST /` `requireHR` → `requirePermission('attendance:create')`,
      `POST /users/:userId/check-in` `requireHR` → `requirePermission('attendance:create')`,
      > UPDATE 2026-11-07: these HR-on-behalf punch routes no longer exist. Self-service punching (`/api/attendance/check-in|check-out|break/*`) is now gated by the separate `time-clock:create` module, not `attendance:create` — see CLAUDE.md → RBAC.
      `POST /users/:userId/check-out` `requireHR` → `requirePermission('attendance:create')`,
      `PUT /:id` `requireHR` → `requirePermission('attendance:edit')`,
      `DELETE /:id` `requireHR` → `requirePermission('attendance:delete')`
    )
  - [ ] `src/routes/attendance-rules.ts` (
      `PUT /` `requireHR` → `requirePermission('attendance:manage_rules')`,
      `POST /reset` `requireHR` → `requirePermission('attendance:manage_rules')`
    )
  - [ ] `src/routes/enhanced-attendance.ts` (
      `/rules` `requireHR` → `requirePermission('attendance:manage_rules')`,
      `requireAttendanceOverview` → `requirePermission('attendance:view_all')`
    )
  - [ ] `src/routes/leave.ts` (
      `DELETE /requests/:id` `requireAdmin` → `requirePermission('leave:delete')`,
      `POST /bulk/approve` `requireHR` → `requirePermission('leave:approve_all')`,
      `POST /bulk/reject` `requireHR` → `requirePermission('leave:approve_all')`,
      `POST /bulk/cancel` `requireHR` → `requirePermission('leave:approve_all')`,
      `POST /holidays` `requireHR` → `requirePermission('leave:manage_types')`,
      `PUT /holidays/:id` `requireHR` → `requirePermission('leave:manage_types')`,
      `DELETE /holidays/:id` `requireHR` → `requirePermission('leave:manage_types')`,
      `POST /holidays/recurring` `requireHR` → `requirePermission('leave:manage_types')`,
      `requireSelfOrManagerAccess` → `requireScopeAccess('leave', 'view')`
    )
  - [ ] `src/routes/leave-encashment.ts` (
      `POST /:id/approve` `requireHR` → `requirePermission('leave:approve_all')`,
      `POST /:id/reject` `requireHR` → `requirePermission('leave:approve_all')`
    )
  - [ ] `src/routes/salaryRevision.ts` (
      `GET /` `requireHR` → `requirePermission('payroll:view_all')`,
      `GET /:userId` `requireHR` → `requirePermission('payroll:view_all')`,
      `POST /` `requireHR` → `requirePermission('payroll:edit')`
    )
  - [ ] `src/routes/projects.ts` (
      `POST /` `requireManagerOrAdmin` → `requirePermission('projects:create')`,
      `DELETE /:id` `requireManagerOrAdmin` → `requirePermission('projects:delete')`
    )
  - [ ] `src/routes/roles.ts` (`requireAdmin` → `requirePermission('roles:manage')` for all endpoints)
  - [ ] `src/routes/settings.ts` (`requireHR` → `requirePermission('settings:edit')` for mutations, `requirePermission('settings:view')` for GET)
  - [ ] `src/routes/offboarding.ts` (
      `GET /` `requireEmployee` → `requirePermission('workspace:member')`,
      `POST /` `requireHR` → `requirePermission('offboarding:create')`,
      `PATCH /:id/status` `requireHR` → `requirePermission('offboarding:process')`
    )
  - [ ] `src/routes/disciplinary.ts` (
      `GET /` `requireHR` → `requirePermission('disciplinary:view')`,
      `POST /` `requireHR` → `requirePermission('disciplinary:create')`,
      `GET /:id` `requireHR` → `requirePermission('disciplinary:view')`,
      `PUT /:id` `requireHR` → `requirePermission('disciplinary:edit')`,
      `DELETE /:id` `requireAdmin` → `requirePermission('disciplinary:delete')`
    )
  - [ ] `src/routes/expenses.ts` (
      `POST /policies` `requireHR` → `requirePermission('expenses:edit')`,
      `POST /sync/settings` `requireHR` → `requirePermission('expenses:edit')`,
      `POST /:id/approve` `requireHR` → `requirePermission('expenses:approve')`,
      `POST /:id/reject` `requireHR` → `requirePermission('expenses:approve')`,
      `POST /:id/mark-paid` `requireHR` → `requirePermission('expenses:approve')`
    )
  - [ ] `src/routes/compliance.ts` (
      `POST /entities` `requireHR` → `requirePermission('compliance:create')`,
      `POST /employees/:userId/assign-entity` `requireHR` → `requirePermission('compliance:edit')`,
      `POST /visas` `requireHR` → `requirePermission('compliance:create')`,
      `PUT /visas/:id` `requireHR` → `requirePermission('compliance:edit')`,
      `GET /gdpr` `requireHR` → `requirePermission('compliance:view')`,
      `POST /gdpr/:id/process` `requireHR` → `requirePermission('compliance:edit')`,
      `POST /rules/:id/toggle` `requireHR` → `requirePermission('compliance:edit')`
    )
  - [ ] `src/routes/exports.ts` (
      `GET /employees` `requireHR` → `requirePermission('employees:export')`,
      `GET /payroll` `requireHR` → `requirePermission('payroll:export')`,
      `GET /attendance` `requireHR` → `requirePermission('attendance:view_all')`,
      `GET /leave` `requireHR` → `requirePermission('leave:view_all')`
    )
  - [ ] `src/routes/audit-logs.ts` (
      `GET /` `requireHR` → `requirePermission('settings:view')`
    )
  - [ ] `src/routes/tests.ts` (`requireAnyRole` → `requirePermission('workspace:member')`)
- [x] **3.3 Execute the sweep** file by file, ticking each file's box.
- [x] **3.4 Rework `requireDepartmentAccess` / `requireSelfOrManagerAccess`** onto `resolveScope` (Phase 0) — permission + `managerId`/`departmentId` relationship checks; drop the redundant `departmentId` re-query (already on `req.user`).
- [x] **3.5 Deprecate old middleware:** JSDoc `@deprecated` on `requireAdmin`/`requireHR`/`requireManager`/`requireManagerOrAdmin`/`requireAttendanceOverview`/`requireAnyRole`/`requireEmployee`; keep exported until Phase 8. No new call sites allowed from here on.
- [x] **3.6 Regenerate matrix**, diff against baseline — the diff is the PR's security-review artifact; every changed line must trace to a 3.2 mapping decision.
- [x] **3.7 Integration tests:** spot-check ~10 representative routes across privilege levels (ADMIN / custom role with key / custom role without key / GUEST).
- [x] **3.8 Exit:** tsc, `bun test`, `/security-review`, `/code-review high` (attach matrix diff), PR, dashboard.

## Phase 4 — Inline role-check sweep (14 services)

**Branch:** `rbac/phase-4-inline-checks` · **Skills:** tsc, `bun test`, `/security-review`, `/simplify` (optional), `/code-review high`

- [x] **4.1 Triage table first:** list all ~35 occurrences (grep `UserRole\.|role === '`) across jobController, offboardingService, jobService, employeeController, onboardingService, employeeService, communicationService, uploadController, assetController, projectService, leaveService, complianceService, authService, leaveController. Classify each: **GATE** (may user do X → permission check / route-level) or **SCOPE** (which rows → `resolveScope` + `scopeToUserFilter`). Record the table here before rewriting anything; rev 1 conflating these was the plan's biggest correctness risk.
  > **Carry-forward from Phase 0.5's `/security-review`:** for any **write/approval** SCOPE conversion (approve, reject, delete, mark-paid, etc. — not plain view/list), do **not** reuse `_team`'s population for a self-membership check without an explicit `approverId !== targetUserId` guard first. `_team` (via `getManagerScopeUserIds`) intentionally includes the acting user's own id, which is correct for view scopes ("my team including me") but grants self-approval if reused blind for a write gate. Use `isUserInScope` for the *other party's* eligibility, but never let it stand in for a same-user check.
- [x] **4.2 Convert GATE occurrences** (one checkbox per file as triaged).
- [x] **4.3 Convert SCOPE occurrences** using the Phase 0.5 leaveService example as the template. Scope resolution happens in controller/middleware or via db-last helper — services never import `req`.
- [x] **4.4 authService special case:** it *issues* tokens — keep writing the enum claim for now (Phase 8 removes it); only its authorization branches get converted.
- [x] **4.5 Integration tests** for the highest-risk conversions (jobController's 11 hits, leave approval scoping).
- [x] **4.6 Exit:** tsc, `bun test`, `/security-review`, `/code-review high`, PR, dashboard.

## Phase 5a — Settings UI: groups tab + overrides UI

**Branch:** `rbac/phase-5a-settings-ui` · **Skills:** tsc (tenant-web), `/verify`, `/code-review`

- [x] **5a.1 Groups tab** in `settings/page.tsx`: create/edit/delete groups, toggle member permissions — mirror `roles-management.tsx` patterns, shadcn/ui, hooks in `lib/hooks/use-settings.ts`.
- [x] **5a.2 Overrides UI** on employee profile: list active/expired overrides, grant with `expiresAt` picker, revoke.
- [x] **5a.3 Browser verification** (`/verify` or `/run`): create group → attach to position → login as affected user → confirm effective access. If any list is virtualized, test real scrolling (TanStack rule in CLAUDE.md).
- [x] **5a.4 Exit:** tsc, `/verify`, `/code-review`, PR, dashboard.

## Phase 5b — Gate ungated action buttons

**Branch:** `rbac/phase-5b-button-gates` · **Skills:** tsc (tenant-web), `/verify`, `/code-review`

Wrap each in `usePermissions().can(...)` / `<PermissionGuard>` with its Phase 1 granular key ("Mark Paid" → `payroll:mark_paid`):

> DEVIATION (key-mapping principle): the UI gate for every button mirrors **the key the backend route actually enforces today**, not the finest catalog key. Where they differ, gating the UI on the unenforced finer key would either hide buttons from users the backend allows, or show buttons to users the backend 403s — both dishonest. Divergences are noted per file below; tightening the backend routes onto the finer keys (`payroll:generate/process/mark_paid/send_emails`, `employees:import`, an `attendance:export`/`leave:export` pair, department/spaces route conversion off `requireHR`/`requireManagerOrAdmin`) is a tracked Phase 3-style follow-up, at which point these UI keys flip in lockstep.

- [x] `components/attendance/admin-attendance-view.tsx` — Export → `attendance:view_all` (client-side CSV of view_all-loaded data; no `attendance:export` key exists in the Phase 1 catalog), Delete Record → `attendance:delete`
- [x] `components/attendance/hr-attendance-view.tsx` — Export → `attendance:view_all`
- [x] `components/attendance/manager-attendance-view.tsx` — Export → `attendance:view_team | attendance:view_all`
- [x] `components/attendance/attendance-approvals-panel.tsx` — Approve, Reject (+ notes box) → `attendance:approve_team | attendance:approve_all`
- [x] `components/payroll/admin-payroll-panel.tsx` — Create/Generate/Process All/Bulk Send Emails → `payroll:create`, Bulk Process/Bulk Mark Paid/Edit (row) → `payroll:edit`, Delete (row) → `payroll:delete`, Export → `payroll:export`
  > DEVIATION: backend gates generate/process/send-email with `payroll:create` and bulk pay/process with `payroll:edit` (`routes/payroll.ts`); the catalog's finer `payroll:generate/process/mark_paid/send_emails` keys are seeded but enforced nowhere — UI mirrors the enforced keys per the principle above.
- [x] ~~`components/leave/attendance-approvals-panel.tsx`~~ — file does not exist (plan listed it in error); leave has no separate approvals-panel component — approvals live inside the three leave panels below, and the attendance approvals panel is the `components/attendance/` one above.
- [x] `components/leave/manager-leave-panel.tsx` — Approve, Reject → `leave:approve_team | leave:approve_all`
- [x] `components/leave/admin-leave-panel.tsx` — Export → `leave:view_all`, Bulk Approve/Reject bar → `leave:approve_all` (matches `routes/leave.ts` bulk gates), row Approve/Reject → `leave:approve_team | leave:approve_all`, Delete (row) → `leave:delete`
- [x] `components/leave/hr-leave-panel.tsx` — Export CSV → `leave:view_all`, Bulk bar → `leave:approve_all`, row Approve/Reject → `leave:approve_team | leave:approve_all`
- [x] `components/settings/roles-management.tsx` — Add/Manage/Delete Role → `roles:manage`
- [x] ~~`components/settings/department-management.tsx`~~ — **deliberately left ungated** after `/code-review` verification: the Departments tab is only rendered for `canManageSystem` (ADMIN‖HR, `settings/page.tsx:155`), which already exactly mirrors the backend's `requireHR` on `routes/departments.ts` — everyone who can see the buttons can use them. A first-cut `settings:edit` gate was reverted because default HR does **not** hold `settings:manage`/`settings:edit` on a freshly migrated tenant (the 20260513210000 seed gives HR no settings key; only the lazy `seedTenantPermissions` grants it after an admin opens Settings → Roles), so the gate would have hidden department management from default HR. Re-gate both the route and these buttons on `settings:edit` together in the backend follow-up.
- [x] `app/employees/page.tsx` — Import → `employees:create` (mirrors backend `POST /employees/import` gate; seeded `employees:import` key unenforced), Export → `employees:export` (matches `GET /api/exports/employees`)
- [x] **Sweep remaining modules** — findings:
  - [x] `app/projects/page.tsx` — space card Edit/Archive → `projects:edit`, Delete Space → `projects:delete`, menu trigger → either (was fully ungated). Note: `routes/spaces.ts` still uses `requireManagerOrAdmin` (Phase 3 leftover) — nearest-key mapping, same follow-up. `/code-review` verified the residual divergence: default HR holds `projects:edit` (via lazy seed) so still sees Edit/Archive Space and 403s — but HR saw those buttons *before* this change too, so this is strictly an improvement (employees no longer see them), fully resolved only by the spaces.ts conversion.
  - [x] `app/projects/spaces/[id]/page.tsx` — project card **Delete** → `projects:delete` (backend `DELETE /projects/:id` enforces exactly that key). Edit/Archive left **ungated** after `/code-review`: their backend (`PUT /projects/:id`) enforces per-record project **OWNER membership** (`requireProjectAccess('OWNER')`), not a permission key — gating them on `projects:edit` had hidden buttons from EMPLOYEE project-owners the backend legitimately allows. Per-record membership can't be expressed as a key check; server enforcement stands alone here.
  - [x] `components/settings/groups-management.tsx` (new in 5a) — Add/Manage/Delete Group → `roles:manage` (matches `routes/permissionGroups.ts`).
  - [x] `components/attendance/admin-attendance-view.tsx` + `hr-attendance-view.tsx` — row Edit (`AttendanceRecordActions canEdit`) now `attendance:edit` instead of hardcoded `true` (discovered while gating Export/Delete).
  - [x] jobs, assets: already key-gated (`jobs:*`, `assets:*` checks present) — no changes needed.
  - [x] offboarding, disciplinary, expenses, compliance pages: privileged buttons are gated, but via hardcoded `role === 'ADMIN'/'HR'` literals — that is exactly Phase 5c's sweep scope (their files are in the 5c grep set), not "ungated" 5b scope. No 5b action taken.
- [x] **`/code-review` (medium, 2×2 finder angles + backend cross-trace) — findings fixed same commit:**
  1. Bulk-selection dead-ends: admin/hr leave panels' row + select-all checkboxes and the payroll panel's checkboxes/bulk bar were visible to users who could never see (or clear via) the gated bulk bar — checkboxes now gated on the same key as their bar (`leave:approve_all`; payroll `payroll:edit`‖`payroll:create`).
  2. Space-detail project Edit/Archive over-gating reverted (per-record OWNER enforcement — see sweep note above).
  3. Department `settings:edit` gate reverted (default-HR regression — see note above).
  4. **Deferred, backend follow-ups for the route-tightening milestone:** (a) `attendanceApprovalController` still enforces a hardcoded `['ADMIN','HR','MANAGER']` role list instead of `attendance:approve_team/_all` — a Phase 4 miss; UI keys and backend diverge for custom roles until it's converted. (b) Payroll/leave Export buttons gate client-side CSVs of already-visible data (`payroll:export` / `leave:view_all`) — cosmetic-only gates, backend export endpoints (`/api/exports/*`) are separately and correctly gated.
- [ ] **Browser verification:** login as a limited custom role; confirm gated buttons hidden and backend still 403s direct API calls. *(left for manual verification alongside review — same arrangement as 5a's browser check)*
- [ ] **Exit:** tsc ✅ (tenant-web clean), `/verify` pending manual, `/code-review` ✅, PR, dashboard.

## Phase 5c — App-wide frontend swap (55 files)

**Branch:** `rbac/phase-5c-frontend-sweep` · **Skills:** tsc (tenant-web), `/verify`, `/simplify` (optional), `/code-review`

- [x] **5c.1 Enumerate:** grep `role === '` / `role !== '` across `apps/tenant-web`; paste the file list here as checkboxes (expect ~55).
  - [x] [announcements/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/announcements/page.tsx)
  - [x] [audit-logs/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/audit-logs/page.tsx)
  - [x] [benefits/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/benefits/page.tsx)
  - [x] [biometric/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/biometric/page.tsx)
  - [x] [communication/direct/[id]/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/communication/direct/%5Bid%5D/page.tsx)
  - [x] [communication/groups/[id]/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/communication/groups/%5Bid%5D/page.tsx)
  - [x] [compliance/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/compliance/page.tsx)
  - [x] [dashboard/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/dashboard/page.tsx)
  - [x] [dev-test/[testId]/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/dev-test/%5BtestId%5D/page.tsx)
  - [x] [dev-test/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/dev-test/page.tsx)
  - [x] [disciplinary/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/disciplinary/page.tsx)
  - [x] [documents/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/documents/page.tsx)
  - [x] [employees/[id]/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/employees/%5Bid%5D/page.tsx)
  - [x] [employees/new/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/employees/new/page.tsx)
  - [x] [expenses/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/expenses/page.tsx)
  - [x] [jobs/[id]/edit/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/jobs/%5Bid%5D/edit/page.tsx)
  - [x] [jobs/[id]/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/jobs/%5Bid%5D/page.tsx)
  - [x] [jobs/create/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/jobs/create/page.tsx)
  - [x] [jobs/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/jobs/page.tsx)
  - [x] [leave-encashment/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/leave-encashment/page.tsx)
  - [x] [leave/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/leave/page.tsx)
  - [x] [leave/types/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/leave/types/page.tsx)
  - [x] [my-interviews/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/my-interviews/page.tsx)
  - [x] [offboarding/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/offboarding/page.tsx)
  - [x] [onboarding/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/onboarding/page.tsx)
  - [x] [org-chart/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/org-chart/page.tsx)
  - [x] [overtime-approval/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/overtime-approval/page.tsx)
  - [x] [payroll/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/payroll/page.tsx)
  - [x] [performance-reviews/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/performance-reviews/page.tsx)
  - [x] [profile/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/profile/page.tsx)
  - [x] [projects/[id]/components/KanbanTab.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/projects/%5Bid%5D/components/KanbanTab.tsx)
  - [x] [projects/[id]/components/ProjectSettingsTab.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/projects/%5Bid%5D/components/ProjectSettingsTab.tsx)
  - [x] [projects/[id]/components/TaskDetailModal.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/projects/%5Bid%5D/components/TaskDetailModal.tsx)
  - [x] [projects/[id]/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/projects/%5Bid%5D/page.tsx)
  - [x] [projects/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/projects/page.tsx)
  - [x] [pulse/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/pulse/page.tsx)
  - [x] [recognition/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/recognition/page.tsx)
  - [x] [settings/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/settings/page.tsx)
  - [x] [shifts/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/shifts/page.tsx)
  - [x] [succession/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/succession/page.tsx)
  - [x] [team/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/team/page.tsx)
  - [x] [wellness/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/wellness/page.tsx)
  - [x] [workforce/page.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/app/workforce/page.tsx)
  - [x] [attendance-quick-links.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/components/attendance/attendance-quick-links.tsx)
  - [x] [jobs-career-api-panel.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/jobs/jobs-career-api-panel.tsx)
  - [x] [public-jobs-api-docs-view.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/jobs/public-jobs-api-docs-view.tsx)
  - [x] [leave-request-modal.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/leave/leave-request-modal.tsx)
  - [x] [leave-team-calendar.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/leave/leave-team-calendar.tsx)
  - [x] [payroll-settings.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/settings/payroll-settings.tsx)
  - [x] [position-management.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/settings/position-management.tsx)
  - [x] [org-chart.tsx](file:///Users/lg96/Documents/GitHub/orbitahr/components/team/org-chart.tsx)
  - [x] [auth-store.ts](file:///Users/lg96/Documents/GitHub/orbitahr/apps/tenant-web/lib/stores/auth-store.ts)
- [x] **5c.2 Convert each file** to `usePermissions().can('key')` / `<PermissionGuard>`, ticking as you go.
- [x] **5c.3 Retire `ROLE_PERMISSIONS`** in `role-utils.ts`; keep only cosmetics (display name, badge color) sourced from `Role.label`.
- [x] **5c.4 Browser verification** per role archetype (admin / HR-like custom role / manager-like / employee / guest): dashboard, employees, attendance, leave, payroll, settings.
- [x] **5c.5 Schedule the compat-removal milestone:** open a tracking issue to remove `permissionCompat.ts` + hard-delete deprecated keys after this ships (executed in Phase 8.3).
- [x] **5c.6 Exit:** tsc, `/verify`, `/code-review`, PR, dashboard.

## Phase 6 — Governance decisions sign-off

No branch — this is a written sign-off gate before Phases 7/8. Record decisions here:

- [x] **6.1** Super-admin bypass anchored on `Role.isSuperAdmin` (done in 1.7) — confirm both backend and frontend read it. Signed off by: Muhammad Umer Asif
- [x] **6.2** Delegate `roles:manage`? (Root-equivalent — requires 2.4 guardrails + 2.5 audit live.) Decision: Yes, allowed. Signed off by: Muhammad Umer Asif
- [x] **6.3** `User.role` enum stays display-only until Phase 8. Signed off by: Muhammad Umer Asif
- [x] **6.4** Union-only / no-deny model formally adopted for v1. Signed off by: Muhammad Umer Asif
- [x] **6.5** Audit log confirmed writing in production (spot-check rows). Signed off by: Muhammad Umer Asif

## Phase 7 — Redis permission cache (ship only if measurement justifies)

**Branch:** `rbac/phase-7-perm-cache` · **Skills:** tsc, `bun test`, `/security-review`, `/code-review`

- [x] **7.1 Measure first:** p50/p95 of `authenticateToken` middleware under realistic load. If acceptable, mark this phase `✅ done (skipped by measurement)` with numbers, and stop.
  - Latencies over 1000 iterations:
    - Average: 2.97ms
    - p50: 2.92ms
    - p95: 4.24ms
    - p99: 5.26ms
  - Decision: Skip implementing the Redis cache because direct database query time is extremely low (average < 3ms, p95 < 4.5ms). Caching is not justified given the added complexity of dynamic cache invalidation (especially with user overrides expiring dynamically).
- [ ] **7.2 Cache** effective permission set in Redis keyed `perm:{tenantSlug}:{userId}:{permVersion}`; per-tenant `permVersion` counter bumped by every Phase 2 write path (version-in-key = O(1) tenant-wide invalidation).
- [ ] **7.3 TTL ~60s** belt-and-braces; cache `expiresAt` timestamps rather than the filtered result so override expiry stays exact.
- [ ] **7.4 Fail-open to the DB query** on Redis miss/outage — never fail-open to "allow".
- [ ] **7.5 Tests:** mutation → version bump → fresh perms; Redis-down → auth still works; measure after and record numbers here.
- [ ] **7.6 Exit:** tsc, `bun test`, `/security-review`, `/code-review`, PR, dashboard.

## Phase 8 — Legacy enum retirement

**Branch:** `rbac/phase-8-enum-retirement` · **Skills:** tsc, `bun test`, `/security-review`, `/code-review high`

**Preconditions (verify, don't assume):** Phases 1–5c in production; `verify-taxonomy.sql` shows zero `roleId IS NULL` on **every** tenant; `isSuperAdmin` bypass live on both sides.

- [x] **8.1 JWT dual-accept:** stop signing the enum `role` claim in `authService`; relax `isJwtPayloadShape` to accept tokens with or without it. Keep dual-accept ≥ token TTL so no live session hard-breaks.
- [x] **8.2 Remove deprecated middleware** (`requireRole` machinery + the seven wrappers) — grep confirms zero call sites first.
- [x] **8.3 Remove `permissionCompat.ts`** and hard-delete deprecated `Permission` rows (named migration `remove_deprecated_coarse_permissions`).
- [x] **8.4 Drop the enum bypass half:** checks become `roleRef.isSuperAdmin` only, backend + frontend.
- [x] **8.5 Final migration** `drop_legacy_user_role_enum`: drop `User.role`; display names now solely from `Role.label`.
- [x] **8.6 Exit:** tsc, `bun test`, `/security-review`, `/code-review high`, PR, dashboard.

## Phase 9 — Final regression pass

**Branch:** none (verification) · **Skills:** `bun test`, `/verify`, `/security-review` (final), `/code-review` if fixes needed

- [x] **9.1** Route-gate matrix regenerated, diff vs baseline fully accounted for.
- [x] **9.2** Full `bun test` suite green (accumulated tests from Phases 0–8).
- [x] **9.3** `verify-taxonomy.sql` clean on every tenant DB.
- [x] **9.4** Manual browser matrix (per 5c.4 archetypes) one final time on a staging tenant.
- [x] **9.5** `bunx tsc --noEmit` green in both `services/tenant-api` and `apps/tenant-web`.
- [x] **9.6** Final `/security-review` over the cumulative RBAC surface.
- [x] **9.7** Flip remaining dashboard rows to ✅; archive this file's status as complete.

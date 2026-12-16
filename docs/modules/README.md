# OrbitaHR — Module Reference

One document per functional module of the tenant HRMS (`apps/tenant-web` + `services/tenant-api`). Each covers **what the module is for, who uses it, what they can do, the business rules the system enforces, and the API surface**.

> **How these docs are kept accurate.** The *Endpoints* table and the *Default access* table in each file are generated from the code — the route files, `app.ts` mounts and `buildSystemRoles()` — by `scripts/gen-module-docs.ts`. Everything else is hand-written from the services, validators and Prisma schema. After changing routes or default roles run:
>
> ```bash
> bun run scripts/gen-module-docs.ts          # regenerate the tables
> bun run scripts/gen-module-docs.ts --check  # fail if docs are stale (for CI)
> ```
>
> **Reading the *Required permission* column:** `module:action` means `requirePermission`; *any of …* means `requireAnyPermission`. **Any signed-in user** means the route has no module gate; either it's intentionally open to everyone (master-data lists, own notifications, own profile) or the handler applies its own rule, which the module doc describes. **Public** needs no login. **Device** and **Machine** routes authenticate with a device key or shared secret instead of a user token.

## Module index

| Group | Module | Doc | RBAC module(s) |
|---|---|---|---|
| Platform | Authentication & sessions | [auth.md](auth.md) | — |
| Platform | Workspaces | [workspace.md](workspace.md) | `workspace` |
| Platform | Settings & master data | [settings.md](settings.md) | `settings` |
| Platform | Roles & Permissions (RBAC) | [rbac.md](rbac.md) | `settings` |
| Overview | Dashboard | [dashboard.md](dashboard.md) | `dashboard` |
| Overview | Analytics | [analytics.md](analytics.md) | `analytics` |
| People | Employees (+ 1:1 meetings) | [employee.md](employee.md) | `employee`, `team`, `org-chart` |
| People | Onboarding | [onboarding.md](onboarding.md) | `onboarding` |
| People | Offboarding | [offboarding.md](offboarding.md) | `offboarding` |
| Time | Attendance | [attendance.md](attendance.md) | `attendance` |
| Time | Time Clock (self punch) | [time-clock.md](time-clock.md) | `time-clock` |
| Time | Biometric devices | [biometric.md](biometric.md) | `biometric` |
| Time | Leave | [leave.md](leave.md) | `leave` |
| Time | Overtime | [overtime.md](overtime.md) | `overtime` |
| Time | Schedules & shifts | [schedules.md](schedules.md) | `schedules` |
| Compensation | Payroll | [payroll.md](payroll.md) | `payroll` |
| Compensation | Expenses | [expense.md](expense.md) | `expense` |
| Compensation | Leave encashment | [leave-encashment.md](leave-encashment.md) | `leave-encashment` |
| Compensation | Benefits & perks | [benefits.md](benefits.md) | `benefits` |
| Talent | Performance | [performance.md](performance.md) | `performance` |
| Talent | Succession planning | [succession.md](succession.md) | `succession` |
| Talent | Workforce planning | [workforce.md](workforce.md) | `workforce` |
| Talent | Team Pulse | [team-pulse.md](team-pulse.md) | `team-pulse` |
| Talent | Recognition, awards & rewards | [recognition.md](recognition.md) | `recognition` |
| Talent | Disciplinary | [disciplinary.md](disciplinary.md) | `disciplinary` |
| Talent | Wellness | [wellness.md](wellness.md) | `wellness` |
| Hiring | Jobs & recruitment (+ public Career API) | [job.md](job.md) | `job` |
| Hiring | Interviews | [interviews.md](interviews.md) | `interviews` |
| Work | Projects & tasks | [projects.md](projects.md) | `projects` |
| Work | Communication | [communication.md](communication.md) | `communication` |
| Work | Announcements | [announcements.md](announcements.md) | `announcements` |
| Compliance | Compliance | [compliance.md](compliance.md) | `compliance` |
| Compliance | Notifications | [notifications.md](notifications.md) | `notifications` |
| Compliance | Audit logs | [audit-logs.md](audit-logs.md) | `audit-logs` |
| Resources | Documents | [document.md](document.md) | `document` |
| Resources | Assets | [asset.md](asset.md) | `asset` |

---

## Concepts shared by every module

### Tenancy and workspaces
- Each **tenant** (customer company) has its own PostgreSQL database. Nothing in tenant code carries a `companyId` — the database connection *is* the tenant boundary.
- Inside a tenant there can be several **workspaces** (e.g. country entities or business units). Almost every record is scoped to a `workspaceId`. A signed-in session is always bound to **one** active workspace; users switch with `POST /api/auth/switch-workspace`.
- A few catalogs are **tenant-global** (shared by all workspaces): leave types, expense categories, payroll components, positions, currencies.

### Actors
Every module doc lists its actors using these default roles, which are seeded into every new tenant (`packages/shared-types/src/rbacSeed.ts`):

| Role | Typical person | Default reach |
|---|---|---|
| **Super Admin** | Workspace owner, founder, IT admin | Every module, every action, scope `all`. Bypasses permission checks on the API. |
| **HR Manager** | HR team | View / create / edit / approve / export on every module (scope `all`) except `workspace`; no `delete`. |
| **People Manager** | Line manager | View and approve for their **team** (direct reports + departments they head) on core people modules, plus the same self-service as an Employee for their own leave, expenses, overtime, documents and encashment. |
| **Employee** | Every staff member | Self-service: their **own** leave, attendance, expenses, documents, overtime, encashment, recognition. |

Tenants can create **custom roles** and **positions** with any mix of grants. Docs refer to the default roles for readability; what actually matters is the permission held.

### Permissions: module · action · scope
A permission is `module:action` at a **scope**:
- **Actions:** `view`, `create`, `edit`, `delete`, `approve`, `export`, `import`. Some modules support only a subset (e.g. `time-clock` is create-only).
- **Scopes** (narrowest → widest): `own` (records about me) → `team` (my direct reports and departments I head) → `department` (my department subtree) → `all` (whole workspace).
- Effective permissions = role grants + position grants. A `DENY` on a position removes an inherited grant.
- Routes are gated by `requirePermission('module:action')`. Row-level scope is applied in the controller/service, so a `team`-scope manager calling a list endpoint only receives their team's rows.

### Field-level visibility
Modules with sensitive fields (salary, bank details, amounts, ratings, reasons…) let a role **include** or **exclude** specific fields. The API strips hidden fields from responses and rejects writes to fields the actor may not set (`Not permitted to edit: …`). Sensitive fields are listed in each module doc.

### Feature flags (plan)
Most modules also carry a **feature flag** tied to the tenant's subscription plan (e.g. `payroll`, `recruitment`, `wellness`). A module whose feature isn't enabled does not exist for that company, whatever the role, **Super Admins included**:
- **API** — `requirePermission` / `requireAnyPermission` answer 403 `FEATURE_NOT_IN_PLAN`. The module → feature list is `RBAC_MODULE_FEATURES` in `packages/shared-types/src/rbacSeed.ts`. A route of a plan-bound module that is open to every signed-in user needs `requireModuleInPlan('<module>')`.
- **App** — `usePermission` / `useCan` return "not allowed", so the menu, buttons, dashboard panels, profile tabs and the Roles & Permissions matrix leave the module out. Saved role rules for it are kept and apply again after an upgrade.

Core modules (Dashboard, Employees, Team, Org Chart, Settings) have no flag. The `notifications` feature only adds the Notifications page; the bell works on every plan.

### Plan limits
| Guard | Rule | When reached |
|---|---|---|
| **Suspended** | The platform admin switched the company off | 403 `TENANT_SUSPENDED` on every request; the app shows a full-page notice |
| **Trial** | Only the FREE plan is a trial. The end date is set in the admin portal and cleared by moving to a paid plan | 402 `TRIAL_EXPIRED` on every request; full-page notice |
| **People** | `maxUsers`, set per company ("Max People" in the admin portal). Counts every current employee, with or without a login, plus logins that have no employee record. Someone employed in two workspaces with one login counts once. Archiving or offboarding a person frees their place | 403 `USER_LIMIT_REACHED` when adding, copying, importing (per row), restoring or bringing back an employee. Companies already over keep everyone and can still edit them |
| **Workspaces** | Per package, `PLAN_WORKSPACE_LIMITS`: FREE 1, STARTER 1, PROFESSIONAL 2, GROWTH 2, ENTERPRISE 3 | 403 on create; the create buttons are hidden or disabled. Existing workspaces are never removed |
| **Storage** | Per plan or per company, set in the admin portal under Storage | 413 `STORAGE_QUOTA_EXCEEDED` on upload; existing files stay readable |

There is no AI guard yet because there is no AI endpoint; when one is added, give it a module and a plan feature like any other.

### Common record behaviour
- **Soft delete.** Deleting sets `deletedAt`; lists hide deleted rows. Settings → **Trash** can restore or permanently remove them for the record types it covers: employees, documents, expenses, assets, projects, disciplinary cases and policies, perks, announcements and benefit plans. Other soft-deleted records can only be recovered in the database.
- **Archive.** Many lists support archive/restore via `POST /<resource>/bulk` with `action: archive | restore | delete`.
- **Duplicate.** Many resources expose `POST /<resource>/:id/duplicate`.
- **Response format.** `{ success: true, data, message? }` on success; `{ success: false, message, errors? }` with 400/403/404/409 on failure. Business-rule violations come back as 400 with a human-readable `message` — the rule tables in each doc quote those messages.
- **Audit.** Mutations and permission denials are written to the audit log (see [audit-logs.md](audit-logs.md)).

---

## Testing

Every module here is covered by the tenant-api **end-to-end suite** (`services/tenant-api/tests/e2e/`). It drives the real Express app — every router, validator, RBAC gate, controller, service and Prisma query — over HTTP against a disposable PostgreSQL database.

```bash
bun run test:tenant-api:e2e     # migrates orbitahr_tenant_test, then runs every suite
```

| Layer | File | What it proves |
|---|---|---|
| Gate sweep | `modules/gates.e2e.test.ts` | Generated from the route catalog: every gated endpoint answers **401** without a token, **403** for a member with no permissions, and never **5xx** on junk input; the public surface is an explicit allow-list. A new route is covered automatically. |
| CRUD contracts | `modules/resources.e2e.test.ts` + `crud.ts` | For each plain resource: create, validation, read, list, update, duplicate, archive/restore, delete — and that **another workspace can neither see nor change it**. |
| Plan guards | `modules/plan-guards.e2e.test.ts` | Every route of a module outside the plan is refused, even for a Super Admin; the user and workspace limits hold under concurrent requests; ended trials and suspended companies are refused. Use `withPlan({...})` to change the plan in a test. |
| Workflows | `modules/<area>.e2e.test.ts` | Business rules end to end: leave approval and the balance ledger, payroll maths and payslip access, expense decisions, onboarding/offboarding cascades, the Career API, e-signatures, device punches… |

Notes:
- The harness substitutes only tenant resolution (pinned to the test DB), outbound email (recorded, so tests assert on it) and rate limits. It refuses to run against `tenant_default` or any non-`_test` database.
- Each file gets its own isolated pair of workspaces and a fixed cast: Super Admin, HR Manager, People Manager, Employee (reports to the manager), a peer, a member with no permissions, and an HR Manager in a second workspace.
- Document object-key, signature and dossier flows use a local metadata stub. Real MinIO upload transport tests run only when `E2E_MINIO_READY=true` and are otherwise skipped.

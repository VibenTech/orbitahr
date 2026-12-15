# Roles & Permissions (RBAC)

**Gated by:** `settings:view` (read) and `settings:edit` (write) · **UI:** Settings → Roles & Permissions

## Purpose
Decides what every user can see and do, module by module, down to individual fields. Every route in the API is gated through this system, and every UI element hides itself when the user lacks the matching grant.

## Actors
| Actor | What they do |
|---|---|
| **Super Admin** | Everything, including editing the Super Admin role and assigning it. |
| **Settings admin** (`settings:edit`, e.g. HR Manager) | Creates and edits roles and positions, assigns roles, previews effective access. Can only grant permissions they hold themselves. |
| **Every user** | Receives their effective permissions at login. |

## The model
```
User ──(1 role assignment per workspace)──► Role ──► Permission rows
  └──(employee record)──► Position ──► Position permission rows (can ALLOW or DENY)
```

| Element | Meaning |
|---|---|
| **Module** | A feature area, e.g. `leave`, `payroll`, `time-clock`. The catalog is `RBAC_MODULE_IDS` in `packages/shared-types/src/rbacSeed.ts`, mirrored by `MODULES` in `apps/tenant-web/src/lib/orbita/rbac.ts`. |
| **Action** | `view`, `create`, `edit`, `delete`, `approve`, `export`, `import`. Some modules allow only a subset (`RBAC_MODULE_ACTIONS`; e.g. `time-clock` is create-only). |
| **Scope** | `own` → `team` (direct reports + departments the user heads) → `department` (the user's department subtree) → `all`. `WORKSPACE`/`ORGANIZATION` exist in the database but behave as `all`. |
| **Field rule** | `all`, or `include`/`exclude` a list of the module's fields. Hidden fields are removed from responses and can't be written. Exception: a role held wider than `own` never hides the user's *own* bank details from them. |
| **Effect** | `ALLOW`, or `DENY` (positions), which removes an inherited grant. |
| **Role** | Organisation-wide named bundle of permissions. Can have a parent role. Four are seeded as **system roles**. |
| **Position** | A job title (org-wide) that can carry extra permissions, layered on top of the role. |

A role holds **one row per module + action**, so the same module/action can't exist at two scopes. When a capability needs different audiences (e.g. "punch my own time" vs "record anyone's attendance"), it becomes its own module.

## Default system roles
| Role | Summary |
|---|---|
| **Super Admin** | Every module and action at `all`, except `time-clock`. **Bypasses permission checks** on the API. |
| **HR Manager** | view/create/edit/approve/export at `all` on every module except `workspace`; plus `time-clock:create`. |
| **People Manager** | view + approve at `team` on core people modules; **create at `own`** on the self-service modules (a manager files their own leave, expenses, overtime, documents, encashment and manual attendance); recognition at `all`; own-scope reads; org chart; team assets; `time-clock:create`. Existing tenants get the self-service grants from migration `20261107000003_people_manager_self_service`. **Bank details of their reports are hidden** (employee record and payslips) but their own are not; existing tenants get this from `20261215000000_people_manager_hide_bank_details`, which leaves customised field rules alone. |
| **Employee** | view + create at `own` on self-service modules (leave, attendance, expense, document, overtime, leave-encashment, recognition); own-scope reads; org chart; own assets without cost fields; `time-clock:create`. |

The detailed default grants for each module are in each module's doc.

## How access is resolved
1. At sign-in and on each request, `resolveEffectivePermissions` combines the user's role chain (role + parents) for the active workspace with their position's permissions. A position `DENY` removes the grant.
2. The result is cached (`EffectivePermissionCache`). **Any change to roles, permissions, position permissions or role assignments must call `invalidateEffectivePermissions()`.**
3. **API:** `requirePermission('module:action')` / `requireAnyPermission([...])` on every route. Super Admins pass automatically. Each denial is written to the [audit log](audit-logs.md).
4. **Rows:** controllers resolve the user's widest scope for the action and filter or guard records.
5. **Fields:** responses are filtered and writes checked against field rules (`Not permitted to edit: salary`).
6. **Export buttons** show with the module's `export` right, or when the person sees only their own rows (`useCanExport`). The shared table reads the module from the page it sits on.
7. **UI:** `useCan()` / `usePermission()` read the rules sent at login. Super Admin is treated as allowed everywhere, except where a feature deliberately checks for an explicit grant ([Time Clock](time-clock.md)).

## Managing roles
| Action | Endpoint | Rules |
|---|---|---|
| List / view roles | `GET /api/roles`, `GET /api/roles/:id` | `settings:view` |
| Preview a user's effective access | `GET /api/roles/preview` | Role + position combined, the same way enforcement does it. |
| Create / edit | `POST /api/roles`, `PATCH /api/roles/:id` | **No privilege escalation:** you can only grant module/action pairs you hold yourself (Super Admins exempt). Only a Super Admin can edit the Super Admin role. A parent role counts as part of what you grant, must exist and can't form a loop. Names are unique (`A role with this name already exists`). |
| Duplicate | `POST /api/roles/:id/duplicate` | Same ceiling: you can't copy a role that holds more than you do. The copy keeps the parent role. |
| Assign / unassign | `POST /api/roles/:id/assign`, `POST /api/roles/unassign` | **One active role per user.** Assigning replaces any existing assignment. You can't assign a role that gives more than you hold, and only a Super Admin can assign the Super Admin role or change another Super Admin's role. |
| Delete | `DELETE /api/roles/:id` | System roles can't be deleted. Roles still assigned to users can't be deleted (`Cannot delete a role that is assigned to users — reassign them first`), nor can a role others inherit from. |
| Position permissions | `GET/PUT /api/positions/:id/permissions` | Same validation and ceiling as role permissions. |

**The ceiling covers every route to access.** Giving an employee a position needs you to hold that position's permissions, and only a Super Admin can reset a Super Admin's password or change their sign-in email. On the employee form a refused role is reported in the message while the rest is saved. The checks live in `utils/grantCeiling.ts`; use them for any new way of handing out access.

Every permission saved is validated: known module, known action, action supported by the module, valid scope and field mode.

## Adding a new module (developer checklist)
1. Gate every route with `requirePermission('<module>:<action>')`.
2. Add the module to `RBAC_MODULE_IDS` (and to `RBAC_MODULE_ACTIONS` if it supports only some actions).
3. Mirror it in `MODULES` in `rbac.ts` with its field list (and `actions` if restricted).
4. Add default grants to `buildSystemRoles()` where appropriate.
5. Add the enum value to `RbacModule` in `schema.prisma` with a migration, plus a backfill migration if existing roles need it.
6. Write `docs/modules/<module>.md` and run `bun run scripts/gen-module-docs.ts`.

## Endpoints
<!-- BEGIN:endpoints roles,positions -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/roles` | `settings:view` |
| GET | `/api/roles/preview` | `settings:view` |
| GET | `/api/roles/:id` | `settings:view` |
| POST | `/api/roles` | `settings:edit` |
| POST | `/api/roles/unassign` | `settings:edit` |
| POST | `/api/roles/:id/duplicate` | `settings:edit` |
| POST | `/api/roles/:id/assign` | `settings:edit` |
| PATCH | `/api/roles/:id` | `settings:edit` |
| PUT | `/api/roles/:id` | `settings:edit` |
| DELETE | `/api/roles/:id` | `settings:edit` |
| GET | `/api/positions` | Any signed-in user |
| GET | `/api/positions/:id` | Any signed-in user |
| GET | `/api/positions/:id/permissions` | `settings:view` |
| POST | `/api/positions` | `settings:edit` |
| POST | `/api/positions/bulk` | `settings:edit` |
| PATCH | `/api/positions/:id` | `settings:edit` |
| PUT | `/api/positions/:id` | `settings:edit` |
| PUT | `/api/positions/:id/permissions` | `settings:edit` |
| DELETE | `/api/positions/:id` | `settings:edit` |
<!-- END:endpoints -->

## Known gaps
- The escalation ceiling compares module/action pairs, not scope. Someone holding `leave:view` at `own` can author a role granting `leave:view` at `all`.

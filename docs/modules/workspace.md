# Workspaces

**RBAC module:** `workspace` · **UI:** workspace switcher in the top bar; Settings → General / Workspaces

## Purpose
A tenant (one customer company and its database) can run several **workspaces**: separate legal entities, countries or business units. Each has its own employees, departments, leave, payroll and so on. Users can belong to several and switch between them.

## Actors
| Actor | What they do |
|---|---|
| **Super Admin / owner** | Creates, renames, sets the default and deletes workspaces. |
| **Delegated admin** | Any custom role granted `workspace:*` in Roles & Permissions. |
| **Every user** | Sees their current workspace (`GET /api/workspaces/current`) and switches between workspaces they belong to. |

HR Manager deliberately has **no** `workspace` grant by default. Structural changes stay with the owner unless delegated.

## Key concepts
- **Workspace** — name (≤ 100 characters), **slug** (generated from the name, globally unique, never changes), description, timezone, `isDefault`.
- **Membership** — links a user to a workspace (`ACTIVE`, `INVITED`, `SUSPENDED`, `REVOKED`). One membership per user is their default.
- **Roles are organisation-wide.** System roles have no workspace, so a new workspace needs no permission set-up; existing role assignments apply automatically.
- **Isolation** — almost every query in the API filters by the caller's active workspace.

## Workflows
- **Create** — `POST /api/workspaces`. The slug is derived from the name with a numeric suffix if taken. The creator automatically gets an active membership. Refused once the company has as many workspaces as its package includes (see *Plan limits* in the [README](README.md#plan-limits)).
- **Rename / edit** — `PATCH /api/workspaces/:id` or Settings → General (`workspace:edit`). Changing the slug is refused (`Slug cannot be changed`).
- **Set default** — `POST /:id/set-default` makes it the tenant's default (unsetting the previous one).
- **Delete** — check the effect first with `GET /:id/delete-impact`, then `DELETE /:id` in one of two modes:

| Mode | Effect |
|---|---|
| **purge** | Permanently deletes everything in the workspace, in an order that respects every database constraint. Audit and activity logs survive with their workspace link cleared. |
| **migrate** | Moves everything to a **target workspace**: rewrites the workspace on every workspace-scoped table, **merges departments by name**, merges memberships, clears permission caches and renames rows that would clash with a unique name in the target. Refused if employees conflict (`Employee conflicts prevent migration`). |

Rules: the only workspace can't be deleted (`Cannot delete the only workspace`); the migrate target must exist and differ from the source (`Target workspace cannot be the workspace being deleted`, `targetWorkspaceId is required for migrate mode`).

## Permissions
<!-- BEGIN:defaults workspace -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `workspace` | view, create, edit, delete, approve, export, import (all) | — | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Name, Description, Timezone.

## Endpoints
<!-- BEGIN:endpoints workspaces -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/workspaces` | `workspace:view` |
| GET | `/api/workspaces/current` | Any signed-in user |
| POST | `/api/workspaces` | `workspace:create` |
| PATCH | `/api/workspaces/:id` | `workspace:edit` |
| POST | `/api/workspaces/:id/set-default` | `workspace:edit` |
| GET | `/api/workspaces/:id/delete-impact` | `workspace:delete` |
| DELETE | `/api/workspaces/:id` | `workspace:delete` |
<!-- END:endpoints -->

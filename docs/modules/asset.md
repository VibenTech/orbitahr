# Assets

**RBAC module:** `asset` · **Feature flag:** `assets` · **UI:** Resources → Assets (`/assets`)

## Purpose
Tracks company equipment (laptops, phones, monitors, vehicles…): who has it, its condition and value, its history, and its maintenance.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Sees the equipment assigned to them, **without** price, purchase cost, vendor or depreciation (hidden by default). |
| **People Manager** | Sees equipment held by themselves and their team, with full detail. |
| **HR / IT admin** | Registers assets, assigns and unassigns, logs maintenance, sees stats. |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Asset** — **tag** (unique), name, category, serial, **status** (`AVAILABLE`, `ASSIGNED`, `IN_REPAIR`, `RETIRED`), **condition** (`NEW`, `EXCELLENT`, `GOOD`, `FAIR`, `POOR`), office/location, value (starts at the purchase cost unless another is given) and purchase cost (cents), purchase date, vendor, notes; while assigned: holder, assigned-at, assigned-by, expected return date.
- **History** — an entry for each assignment, return and change (`GET /:id/history`).
- **Maintenance** — type, status, scheduled/completed dates, cost, vendor, notes.

## Workflows
1. **Register** — `POST /api/assets`. The tag must be unique (`Asset tag already exists`).
2. **Assign** — `POST /:id/assign` with the employee. Retired or in-repair assets can't be assigned (`Cannot assign a retired asset`, `Cannot assign an asset currently in repair`). Reassigning an asset that someone else holds counts as a return from them first. The new holder gets an *asset assigned* email and the previous holder an *asset returned* email (if enabled in [email settings](settings.md)).
3. **Unassign / return** — `POST /:id/unassign`. The asset must be assigned (`Asset is not assigned`). The previous holder gets an *asset returned* email.
4. **Maintenance** — log, update and close maintenance records under `/api/assets/maintenance`.
5. **Insight** — `GET /stats` (counts by status and value), `GET /categories`, `GET /assignments`.

### Scope rules
- **Read:** `own` = assets assigned to me. `team`/`department` = assigned to me or anyone I manage. `all` = everything.
- **Write** (assign, unassign, edit, delete): an own/team/department holder may only touch assets whose holder is inside their scope. An **unassigned** asset has no holder to match, so changing it needs `all` scope (`Access denied: asset out of scope`).
- **Field rules:** writing a field the role hides is refused (`Not permitted to edit: value, vendor`).

### Rules
- Serial numbers are unique, like tags. The expected return date can't be before today.
- A maintenance record of type *Repair* that is in progress moves the asset to `IN_REPAIR`. A retired asset stays retired.

## Menu link
Someone whose view right covers only their own records sees this page in the sidebar and in search only once an asset is assigned to them. The page still opens by its address.

## Permissions
<!-- BEGIN:defaults asset -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `asset` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Value, Purchase Cost, Vendor, Depreciation (excluded for the default Employee role). Other catalog fields: Asset Name, Serial Number, Assigned Date, Condition, Location, Category.

## Endpoints
<!-- BEGIN:endpoints assets -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/assets` | `asset:view` |
| GET | `/api/assets/stats` | `asset:view` |
| GET | `/api/assets/categories` | `asset:view` |
| GET | `/api/assets/assignments` | `asset:view` |
| POST | `/api/assets/bulk` | `asset:delete` |
| GET | `/api/assets/maintenance` | `asset:view` |
| POST | `/api/assets/maintenance` | `asset:edit` |
| PATCH | `/api/assets/maintenance/:id` | `asset:edit` |
| PUT | `/api/assets/maintenance/:id` | `asset:edit` |
| DELETE | `/api/assets/maintenance/:id` | `asset:edit` |
| GET | `/api/assets/:id` | `asset:view` |
| GET | `/api/assets/:id/history` | `asset:view` |
| POST | `/api/assets/:id/duplicate` | `asset:create` |
| POST | `/api/assets` | `asset:create` |
| PATCH | `/api/assets/:id` | `asset:edit` |
| PUT | `/api/assets/:id` | `asset:edit` |
| POST | `/api/assets/:id/assign` | `asset:edit` |
| POST | `/api/assets/:id/unassign` | `asset:edit` |
| DELETE | `/api/assets/:id` | `asset:delete` |
<!-- END:endpoints -->

## Known gaps
- Assets aren't recovered automatically when an employee is offboarded; the *Collect company laptop and devices* task is manual.
- Depreciation is a catalog field only; nothing calculates it.

# Schedules & Shifts

**RBAC module:** `schedules` · **Feature flag:** `schedules` · **UI:** Time → Schedules (`/shifts`)

## Purpose
Defines working shifts and who works them, and when. An employee's assigned shift is what [Attendance](attendance.md) measures lateness and early leave against. Without one, the attendance policy's standard hours apply.

## Actors
| Actor | What they do |
|---|---|
| **HR / workforce planner** (`schedules:create/edit/delete`) | Defines shifts, assigns them, applies templates and rosters, publishes. |
| **Everyone with `schedules:view`** | Sees shifts and assignments within their scope. |

The default Employee and People Manager roles have **no** `schedules` grant, so schedules are an HR/Admin tool by default.

## Building blocks
| Object | What it is |
|---|---|
| **Shift** (`Schedule`) | Workspace-scoped definition: unique name, start and end time (`HH:mm`, checked when saved, also on template slots; end earlier than start means an overnight shift), colour, recurrence, `publishedAt`. |
| **Assignment** | Puts one employee on one shift from `startDate` to an optional `endDate`. Open-ended when there's no end date. |
| **Shift template** | Reusable pattern (e.g. "Rotating 3-shift") with a cycle length in weeks and a set of shift slots. |
| **Roster** | A named group of employees (optionally tied to a department) plus a set of shifts, applied together. |

## Workflows
1. **Define shifts** — name + start/end time. Names are unique per workspace.
2. **Apply a template** — `POST /api/shift-templates/:id/apply` turns the template's slots into real shifts. A slot whose name matches an existing shift (case-insensitive) **reuses** it instead of creating a duplicate. Result: `Applied — N shift(s) created, M reused`.
3. **Assign** — one at a time (`POST /api/schedule-assignments`) or in bulk via a roster.
4. **Apply a roster** — `POST /api/rosters/:id/apply` creates an assignment for **every employee × every shift** in the roster for the given start date, skipping pairs that already exist. Result: `Applied — N assignment(s) created, M skipped`. Coverage is always computed live from assignments, never stored. The roster's `lastAppliedAt` is updated.
5. **Publish** — `POST /api/schedules/publish` stamps `publishedAt` on every shift in the workspace that has at least one assignment (`Published N shift(s)`).

### How attendance uses it
On check-in, the system picks the employee's assignment covering that date (latest `startDate` first) and uses its shift's start/end times for lateness and early-leave calculations.

## Business rules
| Rule | Message |
|---|---|
| Shift name unique and required; start/end required | `A shift with this name already exists` / `Start and end time are required` |
| Assignment needs an existing employee and shift | `Employee not found` / `Shift not found` |
| Template / roster names unique | `A template with this name already exists` / `A roster with this name already exists` |
| Template needs at least one shift | `At least one shift is required` |
| Applying an empty roster or template fails | `This roster has no employees to apply` / `This roster has no shifts to apply` / `This template has no shifts to apply` |

**Archiving a shift** hides it and its assignments, and it stops counting for lateness from the next day. Days before that keep being judged by its hours.

**Archiving an assignment** that has started ends it yesterday; one that hasn't started is removed.

## Permissions
<!-- BEGIN:defaults schedules -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `schedules` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Shift Name, Start Time, End Time, Employee, Recurrence, Status.

## Endpoints
<!-- BEGIN:endpoints schedules,schedule-assignments,shiftTemplates,rosters -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/schedules` | `schedules:view` |
| GET | `/api/schedules/:id` | `schedules:view` |
| POST | `/api/schedules` | `schedules:create` |
| POST | `/api/schedules/bulk` | `schedules:delete` |
| POST | `/api/schedules/publish` | `schedules:edit` |
| PATCH | `/api/schedules/:id` | `schedules:edit` |
| PUT | `/api/schedules/:id` | `schedules:edit` |
| DELETE | `/api/schedules/:id` | `schedules:delete` |
| GET | `/api/schedule-assignments` | `schedules:view` |
| GET | `/api/schedule-assignments/:id` | `schedules:view` |
| POST | `/api/schedule-assignments` | `schedules:edit` |
| POST | `/api/schedule-assignments/bulk` | `schedules:delete` |
| PATCH | `/api/schedule-assignments/:id` | `schedules:edit` |
| PUT | `/api/schedule-assignments/:id` | `schedules:edit` |
| DELETE | `/api/schedule-assignments/:id` | `schedules:delete` |
| GET | `/api/shift-templates` | `schedules:view` |
| GET | `/api/shift-templates/:id` | `schedules:view` |
| POST | `/api/shift-templates` | `schedules:create` |
| POST | `/api/shift-templates/bulk` | `schedules:delete` |
| POST | `/api/shift-templates/:id/apply` | `schedules:edit` |
| PATCH | `/api/shift-templates/:id` | `schedules:edit` |
| PUT | `/api/shift-templates/:id` | `schedules:edit` |
| DELETE | `/api/shift-templates/:id` | `schedules:delete` |
| GET | `/api/rosters` | `schedules:view` |
| GET | `/api/rosters/:id` | `schedules:view` |
| POST | `/api/rosters` | `schedules:create` |
| POST | `/api/rosters/bulk` | `schedules:delete` |
| POST | `/api/rosters/:id/apply` | `schedules:edit` |
| PATCH | `/api/rosters/:id` | `schedules:edit` |
| PUT | `/api/rosters/:id` | `schedules:edit` |
| DELETE | `/api/rosters/:id` | `schedules:delete` |
<!-- END:endpoints -->

## Known gaps
- Publishing doesn't notify employees, and unpublished shifts still count for attendance.
- Overlapping assignments for the same employee aren't prevented. Attendance uses the one with the latest start date.
- Employees have no self-service view of their own shift by default (no `schedules:view`).

# Onboarding

**RBAC module:** `onboarding` · **Feature flag:** `onboarding` · **UI:** People → Onboarding (`/onboarding`)

## Purpose
Gets a new hire productive. HR starts an onboarding process for an employee; the system attaches a standard checklist covering IT, HR, Finance, Manager and Legal tasks, and tracks it to completion. While the process is open the employee's status is `ONBOARDING`; completing it makes them `ACTIVE`.

## Actors
| Actor | What they do |
|---|---|
| **New hire (Employee)** | Sees their own checklist (`onboarding:view` at `own`) and gets a welcome notification and email. |
| **People Manager** | Views their team's onboarding (`onboarding:view` at `team`). |
| **HR Manager** | Starts processes, ticks off tasks, changes status, sees upcoming starts. |
| **Super Admin** | Everything, including deleting a process. |

## Workflow

```
start ──► IN_PROGRESS ──(all tasks done, or status set)──► COMPLETED
               │                                              │
               └──► CANCELLED                (untick a task) ─┘──► back to IN_PROGRESS
```

1. **Start** — `POST /api/onboarding` with the employee, start date, optional target date and notes. The employee must belong to this workspace, and can't already have an `IN_PROGRESS` process (`Onboarding process already exists for this employee`). A cancelled or archived process is replaced by the new one; a completed one blocks another unless the person has since left and come back. The target date can't be before the start date.
2. In one transaction the process is created as `IN_PROGRESS` with the **13 default tasks**, and the employee's status becomes `ONBOARDING`.
3. The new hire gets an in-app *"Welcome! Your onboarding has started"* notification and an onboarding email (if that email type is enabled in [email settings](settings.md)).
4. **Tasks** are toggled with `PATCH /api/onboarding/tasks/:taskId/toggle`. Ticking the **last** open task completes the process automatically and sets the employee `ACTIVE`. Unticking a task on a completed process reopens it (`IN_PROGRESS`, employee back to `ONBOARDING`).
5. **Manual status change** — `PATCH /api/onboarding/:id/status`:

| New process status | Employee status becomes |
|---|---|
| `PENDING` / `IN_PROGRESS` | `ONBOARDING` |
| `COMPLETED` | `ACTIVE` |
| `CANCELLED` | `ACTIVE` |

### Default checklist
| Category | Tasks |
|---|---|
| IT | Set up workstation and software access · Configure email and communication accounts · Create and share system credentials |
| HR | Complete employment paperwork and contracts · Complete compliance and policy training · Update personal details and emergency contacts |
| Finance | Complete payroll and bank information form · Review and sign benefits enrollment |
| Manager | Meet with direct manager for role overview · Review team goals and ongoing projects · Get introduced to key team members |
| Legal | Review and sign company NDA · Complete data protection and security training |

### Other views
- **Today's tasks** (`/today-tasks`) — the checklist, open tasks first, for the hires the viewer's `onboarding:view` scope covers: `all` sees everyone's, `department` that department's, `team` their own and their direct reports', `own` only their own. Each task carries `canToggle`; someone who may only look sees it without a tick box. A finished checklist stays for a day, so the last tick can be undone, then drops off.
- **Upcoming starts** (`/upcoming-starts`) — hires with a start date coming up, with the same visibility as today's tasks. The process list and a single process follow the same scope.
- **By employee** (`/employee/:userId`) — the process for one person.

## Menu link
Someone whose view right covers only their own records sees this page in the sidebar and in search only once they have an onboarding checklist. The page still opens by its address.

## Permissions
<!-- BEGIN:defaults onboarding -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `onboarding` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Employee, Role, Start Date, Progress, Tasks, Stage. None are marked sensitive.

## Endpoints
<!-- BEGIN:endpoints onboarding -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/onboarding` | `onboarding:view` |
| GET | `/api/onboarding/templates` | `onboarding:view` |
| GET | `/api/onboarding/today-tasks` | `onboarding:view` |
| GET | `/api/onboarding/upcoming-starts` | `onboarding:view` |
| GET | `/api/onboarding/:id` | `onboarding:view` |
| GET | `/api/onboarding/employee/:userId` | `onboarding:view` |
| POST | `/api/onboarding` | `onboarding:create` |
| PATCH | `/api/onboarding/:id/status` | `onboarding:edit` |
| PATCH | `/api/onboarding/:id` | `onboarding:edit` |
| DELETE | `/api/onboarding/:id` | `onboarding:delete` |
| PATCH | `/api/onboarding/tasks/:taskId/toggle` | `onboarding:view` |
| GET | `/api/onboarding-processes` | `onboarding:view` |
| GET | `/api/onboarding-processes/templates` | `onboarding:view` |
| GET | `/api/onboarding-processes/today-tasks` | `onboarding:view` |
| GET | `/api/onboarding-processes/upcoming-starts` | `onboarding:view` |
| GET | `/api/onboarding-processes/:id` | `onboarding:view` |
| GET | `/api/onboarding-processes/employee/:userId` | `onboarding:view` |
| POST | `/api/onboarding-processes` | `onboarding:create` |
| PATCH | `/api/onboarding-processes/:id/status` | `onboarding:edit` |
| PATCH | `/api/onboarding-processes/:id` | `onboarding:edit` |
| DELETE | `/api/onboarding-processes/:id` | `onboarding:delete` |
| PATCH | `/api/onboarding-processes/tasks/:taskId/toggle` | `onboarding:view` |
<!-- END:endpoints -->

Mounted at both `/api/onboarding` and `/api/onboarding-processes`.

## Known gaps
- **Templates are placeholders.** `GET /api/onboarding/templates` returns four hard-coded sample templates (Engineering, Sales, Design, Operations). Every process gets the same 13 default tasks, and there's no way to define a custom checklist yet.
- Tasks have a category but no assignee or due date, so IT, Finance and Legal tasks aren't routed to those teams.

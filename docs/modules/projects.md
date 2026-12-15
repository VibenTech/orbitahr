# Projects & Tasks

**RBAC module:** `projects` (covers spaces, projects and tasks) · **Feature flag:** `projects` · **UI:** Work → Projects (`/projects`)

## Purpose
Lightweight work management inside the HRMS: group work into **spaces**, track **projects** with members, status, budget and a configurable Kanban board, and break them into **tasks** with assignees, sub-tasks and comments.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Sees projects and tasks (`projects:view` at `own`). |
| **People Manager** | Sees their team's projects (`projects:view` at `team`). |
| **HR Manager / project lead** (`projects:create/edit`) | Creates spaces and projects, manages members, creates and moves tasks, comments. |
| **Project Manager** (a custom role with `projects` view/create/edit at `all`) | Runs every project: spaces, settings, members, ownership and tasks. Can't delete projects or spaces. Picks members from the staff directory, which needs `org-chart:view`. |
| **Super Admin** | Everything, including deleting spaces and projects. |

Creating and editing **tasks** needs `projects:edit`. By default only HR Manager and Super Admin have it. People on a task or project can do less; see *Who sees and changes what*.

## Key concepts
| Object | Fields |
|---|---|
| **Space** | Name, description, icon, colour. A folder for projects. A project without one is listed under *Not in a space*. |
| **Project** | Space, name, client, owner, creator, **status** (`ON_TRACK`, `AT_RISK`, `DELAYED`, `DONE`), progress %, **priority** (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), start/due date, budget, description, custom **Kanban columns** and task priorities (JSON). |
| **Project member** | Employee + role in the project (e.g. `OWNER`, `MEMBER`). |
| **Task** | Project, optional parent task (sub-tasks), title, description, status, priority, Kanban column + position, task number, **assignees** (several), tags, story points, time estimate/spent, start/due date, completion. |
| **Task comment** | Author + content. |

## Workflows
- **Create a project** — the creator is automatically enrolled as a member so they can always see it. Invited members must belong to the workspace.
- **Members** — `POST /api/projects/:id/members` adds someone from the same workspace (`Already a member` if they're on it). The added employee always gets an in-app *"Added to project"* notification and, if enabled in [email settings](settings.md), an email. **The last owner can't be removed** (`Cannot remove the only project owner. Please transfer ownership to another member first.`).
- **Change the owner** — Team → star icon, or `PATCH /api/projects/:id` with `ownerEmployeeId`. The new owner must already be a member (`Add this person to the project before making them its owner`) and is notified. The old owner stays as a member.
- **Project settings** — client, status, priority, budget (a whole amount in the base currency), dates and space. Fields the role hides are left out of the form and refused by the API (`Not permitted to edit: budget`).
- **Spaces** — *Edit space* renames one or changes its icon and colour. Deleting a space keeps its projects, which move to *Not in a space*.
- **Log time** — the task panel adds minutes to the task's time spent. Assignees and whoever runs the project can do it.
- **Kanban** — drag a card to another column with the mouse, or press and hold it on a touch screen. `PATCH /api/projects/:id/kanban-columns` saves the board's columns. Moving a task updates its `columnId` and `position`.
- **Tasks** — creating a task with assignees emails each assignee (*task assigned*, if enabled). Comments can be deleted by their author (`Not permitted to delete this comment` otherwise).
- **Isolation** — every project, task and space query is confined to the caller's workspace (covered by the `workspaceLeak` integration test).

## Who sees and changes what
- The project list follows the `projects:view` scope: at `own`, people see projects they created, are a member of, or have a task in; `team`/`department` widen this through the reporting line and department. Tasks follow the same rule.
- Each project carries `canEdit`; the board shows edit controls only where they work.
- **Assignees** can change their own task's status, column, position, completion and time spent without `projects:edit`. Other task fields need edit rights over the project.
- **Project members** can comment on its tasks.
- Validation: end date not before start; budget, story points and times are whole numbers, zero or more; status and priority from the lists above; assignees and parent task from the same workspace.
- People get an in-app notice when a task is assigned to them, when someone comments on their task, and when they're added to a project.

- A task can be edited after it's created. People who have left the company aren't offered as members or assignees.

## Permissions
<!-- BEGIN:defaults projects -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `projects` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Budget. Other catalog fields: Project Name, Client/Team, Owner, Status, Progress, Start Date, Due Date.

## Endpoints
<!-- BEGIN:endpoints projects,tasks,spaces -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/projects` | `projects:view` |
| GET | `/api/projects/:id` | `projects:view` |
| POST | `/api/projects` | `projects:create` |
| PATCH | `/api/projects/:id` | `projects:edit` |
| PUT | `/api/projects/:id` | `projects:edit` |
| PATCH | `/api/projects/:id/kanban-columns` | `projects:edit` |
| POST | `/api/projects/:id/members` | `projects:edit` |
| DELETE | `/api/projects/:id/members/:employeeId` | `projects:edit` |
| DELETE | `/api/projects/:id` | `projects:delete` |
| GET | `/api/tasks` | `projects:view` |
| GET | `/api/tasks/:id` | `projects:view` |
| POST | `/api/tasks` | `projects:edit` |
| PATCH | `/api/tasks/:id` | any of `projects:edit`, `projects:view` |
| PUT | `/api/tasks/:id` | any of `projects:edit`, `projects:view` |
| DELETE | `/api/tasks/:id` | `projects:edit` |
| POST | `/api/tasks/:id/comments` | any of `projects:edit`, `projects:view` |
| DELETE | `/api/tasks/:id/comments/:commentId` | any of `projects:edit`, `projects:view` |
| GET | `/api/spaces` | `projects:view` |
| GET | `/api/spaces/:id` | `projects:view` |
| POST | `/api/spaces` | `projects:create` |
| PATCH | `/api/spaces/:id` | `projects:edit` |
| PUT | `/api/spaces/:id` | `projects:edit` |
| DELETE | `/api/spaces/:id` | `projects:delete` |
<!-- END:endpoints -->

## Known gaps
- Project `progress` is a stored number, not calculated from task completion.

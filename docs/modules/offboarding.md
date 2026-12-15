# Offboarding

**RBAC module:** `offboarding` · **Feature flag:** `offboarding` · **UI:** People → Offboarding (`/offboarding`)

## Purpose
Runs an employee's exit: the checklist (access revocation, equipment return, final pay), the exit interview, and a final-settlement estimate. Completing an offboarding **terminates the employee and locks their login**.

## Actors
| Actor | What they do |
|---|---|
| **Leaving employee** | Sees their own process, ticks off their non-sensitive tasks, fills in their exit interview. |
| **Their manager** | Sees the process, ticks tasks, can't read exit-interview answers. |
| **HR Manager** (`offboarding:edit`) | Starts processes, manages every task, reads exit-interview answers, views settlement, completes or cancels. |
| **Department or whole-company viewer** (`offboarding:view` at `department` or `all`) | Reads the processes in that scope. Can't tick tasks or read exit-interview answers. |
| **Super Admin** | Everything, including deleting a process. |

## Workflow

```
start ──► IN_PROGRESS ──complete──► COMPLETED   (employee TERMINATED, login SUSPENDED, sessions revoked)
               └──cancel──► CANCELLED           (employee back to ACTIVE)
```

1. **Start** — `POST /api/offboarding` with the employee, **reason** (`RESIGNATION`, `TERMINATION`, `CONTRACT_END`, `RETIREMENT`), **last working date** (ISO date) and notes. One process is kept per employee: an open one blocks a second (`Offboarding process already exists for this employee`), a cancelled or archived one is replaced, and someone who has gone can't exit again (`This person has already left the company`).
2. The process is created as `IN_PROGRESS` with the **13 default tasks**, and the employee's status becomes `OFFBOARDING`. The employee is notified (`offboardingStarted`).
3. **Tasks** are toggled with `PATCH /api/offboarding/tasks/:taskId/toggle`. Who may toggle:
   - HR (`offboarding:edit`) and Super Admin: any task.
   - The task's assignee: that task.
   - The leaver's manager: any task.
   - The leaving employee: tasks that aren't **IT, Finance or Legal** (those categories are sensitive), unless assigned to them.
4. **Exit interview** — `POST /api/offboarding/:id/exit-interview` stores responses, a rating and a summary. HR records it with *Record exit interview* on the Offboarding page. HR submissions record who conducted it. **Only HR can read the responses**; for everyone else, `responses` is stripped from list and detail views. The exit-interview list (`GET /exit-interviews`) and retention-risk list are for people who see offboarding across the **whole workspace** (`offboarding:view` at `all` scope, or Super Admin); team managers and employees get an empty list, since the feedback is often about them.
5. **Complete** (`PATCH /:id/status` → `COMPLETED`), in one transaction:
   - Employee → `TERMINATED`, `endDate` = last working date.
   - Their user account → `SUSPENDED`.
   - All of their sessions are deleted, so they're signed out everywhere immediately.
6. **Cancel** → employee back to `ACTIVE`. Setting `IN_PROGRESS` again → employee back to `OFFBOARDING`.

### Default checklist
| Category | Tasks |
|---|---|
| IT | Revoke system access and credentials · Collect company laptop and devices · Deactivate email and accounts |
| HR | Complete exit interview · Return employee ID and access card · Update employment records |
| Finance | Process final payroll and dues · Settle pending expense claims · Return company credit cards |
| Manager | Handover ongoing projects and responsibilities · Complete knowledge transfer documentation |
| Legal | Sign exit NDA / non-compete if applicable · Return confidential documents |

### Final settlement
`GET /api/offboarding/:id/settlement` returns a pro-rated final salary for the month of the last working day:

```
finalSalary = (monthly base salary ÷ days in that month) × day-of-month of the last working date
```

The monthly base comes from the employee's compensation in force on that date, the same record payroll reads. The settlement is available through the API only; no screen shows it yet. It is pay, so only HR (`offboarding:edit`), people who see offboarding across the whole company, and the leaver may read it; anyone else gets `Access denied`, the leaver's manager included.

## Access to a single process
`GET /api/offboarding/:id` is open to HR, the leaving employee, their manager, and anyone whose `offboarding:view` scope covers the leaver; anyone else gets `Access denied`. The list follows the same rule, and each task in it carries `canToggle`.

## Menu link
Someone whose view right covers only their own records sees this page in the sidebar and in search only once they have an offboarding process. The page still opens by its address.

## Permissions
<!-- BEGIN:defaults offboarding -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `offboarding` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Reason. Other catalog fields: Employee, Exit Date, Checklist, Status.

## Endpoints
<!-- BEGIN:endpoints offboarding -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/offboarding` | `offboarding:view` |
| GET | `/api/offboarding/exit-interviews` | `offboarding:view` |
| GET | `/api/offboarding/retention-risk` | `offboarding:view` |
| GET | `/api/offboarding/:id/settlement` | `offboarding:view` |
| GET | `/api/offboarding/:id` | Any signed-in user |
| POST | `/api/offboarding` | `offboarding:create` |
| PATCH | `/api/offboarding/:id/status` | `offboarding:edit` |
| PATCH | `/api/offboarding/:id` | `offboarding:edit` |
| DELETE | `/api/offboarding/:id` | `offboarding:delete` |
| PATCH | `/api/offboarding/tasks/:taskId/toggle` | Any signed-in user |
| POST | `/api/offboarding/:id/exit-interview` | Any signed-in user |
| GET | `/api/offboarding-processes` | `offboarding:view` |
| GET | `/api/offboarding-processes/exit-interviews` | `offboarding:view` |
| GET | `/api/offboarding-processes/retention-risk` | `offboarding:view` |
| GET | `/api/offboarding-processes/:id/settlement` | `offboarding:view` |
| GET | `/api/offboarding-processes/:id` | Any signed-in user |
| POST | `/api/offboarding-processes` | `offboarding:create` |
| PATCH | `/api/offboarding-processes/:id/status` | `offboarding:edit` |
| PATCH | `/api/offboarding-processes/:id` | `offboarding:edit` |
| DELETE | `/api/offboarding-processes/:id` | `offboarding:delete` |
| PATCH | `/api/offboarding-processes/tasks/:taskId/toggle` | Any signed-in user |
| POST | `/api/offboarding-processes/:id/exit-interview` | Any signed-in user |
<!-- END:endpoints -->

Mounted at both `/api/offboarding` and `/api/offboarding-processes`. Routes shown as *Signed in* check access in the handler, as described above.

## Known gaps
- **The settlement** leaves out encashable leave, pending expenses and deductions. Treat it as an estimate.
- **Retention risk** (`GET /retention-risk`) is a stub that always returns an empty list.
- Completing offboarding doesn't unassign the leaver's [assets](asset.md) or close their open leave requests.

# Overtime

**RBAC module:** `overtime` · **Feature flag:** `overtime` · **UI:** Time → Overtime (`/overtime-approval`)

## Purpose
Records extra hours worked beyond the normal day and puts them through approval, with a monetary value attached. Separate from the overtime *hours* that [Attendance](attendance.md) calculates automatically from punches: this module is the request-and-approve record.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Logs overtime for themselves and sees their own requests (`own` scope). |
| **People Manager** | Sees and approves or rejects their team's overtime. |
| **HR Manager** | Sees all, approves or rejects, edits. |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Overtime entry** — employee, date, hours, rate multiplier, computed amount (cents), reason, status `PENDING` / `APPROVED` / `REJECTED`.
- **Overtime policy** — the active workspace policy (falling back to a tenant-wide one): daily and weekly threshold hours; base, weekend and holiday multipliers; whether approval is required; comp-time rate and expiry. Read with `GET /api/overtime/policy`.

## Workflow
1. **Log** — `POST /api/overtime` with date, hours (> 0), rate (e.g. `1.5` or `"1.5x"`) and reason. The entry starts as `PENDING`.
2. **Amount** = `hours × hourly rate × rate multiplier`. The hourly rate is derived from the employee's current [compensation](payroll.md): annualised base salary ÷ 2,080 standard hours. A client-supplied rate is ignored. The amount is in the currency the employee is paid in, and totals show one figure per currency. Only an employee with no compensation on file falls back to a flat **25 per hour**.
3. **Decide** — approvers set the status through `PATCH /api/overtime/:id`, which accepts `overtime:edit` or `overtime:approve`. Nobody decides their own request; only a Super Admin is exempt. The manager is notified when overtime is filed (if their role can't approve it, whoever approves for the whole company is told instead), and the employee when it is decided.
4. Row scope limits what each viewer sees: own / team / department / all.

## Business rules
| Rule | Message |
|---|---|
| Employee and date required | `Employee is required` / `Date is required` |
| Hours greater than zero | `Hours must be greater than zero` |
| Writes limited to the actor's scope | `Access denied: employee out of scope` |

## Permissions
<!-- BEGIN:defaults overtime -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `overtime` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team); create (own) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Amount. Other catalog fields: Employee, Date, Hours, Rate, Reason, Status.

## Endpoints
<!-- BEGIN:endpoints overtime -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/overtime/policy` | `overtime:view` |
| GET | `/api/overtime` | `overtime:view` |
| GET | `/api/overtime/:id` | `overtime:view` |
| POST | `/api/overtime` | `overtime:create` |
| POST | `/api/overtime/bulk` | `overtime:delete` |
| PATCH | `/api/overtime/:id` | any of `overtime:edit`, `overtime:approve` |
| PUT | `/api/overtime/:id` | any of `overtime:edit`, `overtime:approve` |
| DELETE | `/api/overtime/:id` | `overtime:delete` |
<!-- END:endpoints -->

## Known gaps
- The policy is read-only: its thresholds, weekend/holiday multipliers and `requiresApproval` aren't applied when an entry is logged, and there's no endpoint to edit it.
- Approved overtime doesn't flow into payroll or comp-time leave automatically (the schema supports `COMP_TIME_CREDIT` ledger entries, but nothing writes them).
- Status changes have no transition rules, so an approved entry can be set back to pending.

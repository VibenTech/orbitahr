# Leave Encashment

**RBAC module:** `leave-encashment` · **Feature flag:** `leave-encashment` · **UI:** Compensation → Leave Encashment (`/leave-encashment`)

## Purpose
Lets an employee turn unused paid leave into money. An approved encashment takes the days out of the employee's [leave balance](leave.md) through the leave ledger, the same way approved leave does.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Requests encashment for **themselves**, cancels their own pending request. |
| **People Manager** | Sees their team's requests. Approves or rejects them. |
| **HR Manager** | Sees all, approves or rejects. |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Encashment request** — employee, leave type, days, rate per day (cents), amount, notes (≤ 500 chars), rejection reason, status `PENDING` / `APPROVED` / `REJECTED`.
- Only leave types flagged **`isEncashable`** qualify.

## Workflow

```
PENDING ──approve──► APPROVED   (ENCASHMENT ledger entry, balance reduced)
   ├────reject────► REJECTED
   └────cancel────► removed (soft-deleted by the requester while pending)
```

1. **Request** — `POST /api/leave-encashment` with leave type and days (> 0). The **rate per day is worked out by the server**: annual base pay (the open compensation record, else the salary on the employee) divided by the workspace's working days in a year (working days per week × 52). A rate sent by the requester is ignored. The payout is in the currency the employee is paid in. With no salary on file the request is refused (`No salary is on file for this employee…`).
   - An own-scope user can only request for themselves (`You can only create encashment requests for yourself`). A team/department-scope user can request only for employees in their team or department.
   - **Balance check at request time.** The days asked for must fit within what's left after subtracting the employee's other pending encashments: `Insufficient balance. You have 10 day(s) total remaining, but 4 day(s) are pending approval.`
2. **Approve** — `POST /api/leave-encashment/:id/approve` (`leave-encashment:approve`, for requests inside the approver's scope). Nobody decides their own request; only a Super Admin is exempt. The balance is checked again. Then, in one transaction, an `ENCASHMENT` ledger entry with negative days is posted and the balance is reduced (`Insufficient balance to approve this encashment` if it no longer fits). When a request is filed, the employee's manager is notified; if their role can't approve encashment, whoever approves for the whole company is told instead.
3. **Reject** — `POST /:id/reject` with an optional reason.
4. **Cancel** — *Withdraw* on the request's row (`POST /:id/cancel`). Only the requester, only while pending (`You can only cancel your own request`, `Only pending requests can be cancelled`). A cancelled request is soft-deleted, not given a status, so it simply disappears from lists. Encashments aren't in the [Trash](settings.md#trash) registry, so a cancellation can't be undone from the UI.

## Business rules
| Rule | Message |
|---|---|
| Leave type must be encashable | `<Type> is not eligible for encashment` |
| Days greater than zero | `Days must be greater than zero` |
| Fits the remaining balance net of pending requests | `Insufficient balance. You have N day(s) total remaining, but M day(s) are pending approval.` |
| Valid transitions only | `Cannot transition encashment from APPROVED to REJECTED` |
| Scope on create and act | `Access denied: Target employee is not in your direct team` |

- **Editing** — a pending request can be edited; the balance and rate are worked out again. A decided one can't.

## Permissions
<!-- BEGIN:defaults leave-encashment -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `leave-encashment` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team); create (own) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Rate/Day, Amount. Other catalog fields: Employee, Leave Type, Days, Status.

## Endpoints
<!-- BEGIN:endpoints leave-encashment -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/leave-encashment` | `leave-encashment:view` |
| GET | `/api/leave-encashment/:id` | `leave-encashment:view` |
| POST | `/api/leave-encashment` | `leave-encashment:create` |
| POST | `/api/leave-encashment/bulk` | any of `leave-encashment:edit`, `leave-encashment:delete` |
| DELETE | `/api/leave-encashment/:id` | `leave-encashment:delete` |
| PATCH | `/api/leave-encashment/:id` | any of `leave-encashment:approve`, `leave-encashment:edit` |
| PUT | `/api/leave-encashment/:id` | any of `leave-encashment:approve`, `leave-encashment:edit` |
| POST | `/api/leave-encashment/:id/cancel` | any of `leave-encashment:create`, `leave-encashment:edit` |
| POST | `/api/leave-encashment/:id/approve` | `leave-encashment:approve` |
| POST | `/api/leave-encashment/:id/reject` | `leave-encashment:approve` |
<!-- END:endpoints -->

## Known gaps
- An approved encashment isn't added to a payroll run automatically.

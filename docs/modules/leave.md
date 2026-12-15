# Leave

**RBAC module:** `leave` (types and policies are gated by `settings:edit`) · **Feature flag:** `leave` · **UI:** Time → Leave (`/leave`)

## Purpose
Employees request time off. Managers and HR approve it through a two-stage flow. Approved leave is deducted from the employee's yearly balance through an auditable ledger. Leave **types** say *what* kinds of leave exist; leave **policies** say *the rules* for each type (entitlement, eligibility, notice, caps, documents, approval).

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Submits requests for themselves, sees their own requests and balances, cancels their own requests (with the same `leave:create` grant they filed with). |
| **People Manager** | Sees their team's requests and clears **stage 1** (manager approval) or rejects. Can't act once a request has moved to HR review. Requests their own leave like any employee. |
| **HR Manager** | Sees everyone. Clears the **final stage**, can fast-track a request straight past the manager stage, rejects, and edits balances. Manages leave types and policies (`settings:edit`). |
| **Super Admin** | Everything, including deleting requests and balances. |

## Key concepts
| Concept | Scope | Description |
|---|---|---|
| **Leave type** | Tenant-wide | Code, name, colour, `isPaid`, `isEncashable` (may be cashed out via [Leave encashment](leave-encashment.md)), active flag, sort order. |
| **Leave policy** | Per leave type; tenant-wide default (`workspaceId = null`) or workspace-specific override | The rule card. Only **one active policy** per (type, workspace) scope. Creating or activating a new one supersedes the previous active policy, which is kept as history. Rows outside their `effectiveFrom`/`effectiveTo` window are ignored. |
| **Leave balance** | One row per employee × type × year | `allocated`, `used`, `carryOver`, `remaining = allocated + carryOver − used`. The row is created the first time it's needed; until then lists show the entitlement the policy grants today. HR can also create or adjust it by hand. |
| **Ledger entry** | Per balance movement | `ACCRUAL`, `CONSUMPTION`, `REVERSAL`, `CARRY_OVER`, `COMP_TIME_CREDIT`, `ENCASHMENT`, `ADJUSTMENT`, `EXPIRY`. Approved leave writes `CONSUMPTION`; cancelling or rejecting approved leave writes `REVERSAL`. |
| **Leave request** | Per employee | Type, start/end date, `halfDay`, computed `days`, reason (≤ 500 chars), optional supporting document, status. |

### Policy settings
| Setting | Meaning |
|---|---|
| `accrualBasis` | `MONTHLY` (earns `accrualRate` days/month), `UPFRONT` (full `maxBalance` for the year), `ON_REQUEST` (no pool, case by case, e.g. unpaid), `PER_EVENT`. |
| `accrualRate`, `maxBalance` | Monthly rate and cap / upfront amount. |
| `carryOverLimit`, `carryOverExpiryMonths` | How much rolls into next year, and when it expires. |
| `paidPercent` | Percentage of pay while on this leave. |
| `waitingPeriodMonths`, `minTenureMonths` | Service required before the type can be used (the larger of the two applies). |
| `advanceNoticeDays` | Minimum days between request and start date. |
| `maxDaysPerRequest` | Cap per single request. |
| `documentRequiredAfterDays` | Requests of this many days or more need a supporting document. |
| `maxConcurrentOnLeave` | How many employees may be off on this type over the same dates. |
| `appliesToAll`, `employmentTypes`, `departmentIds` | Eligibility audience. |
| `requiresApproval` | `false` = auto-approve on submission. |

## Workflow

```
                 ┌── no manager on file ───────────────┐
submit ──► PENDING_MANAGER ──(manager approves)──► PENDING_HR ──(HR approves)──► APPROVED
              │       └──(HR approves: fast-track)────────────────────────────────┘    │
              └──────────── reject (manager or HR) ──► REJECTED ◄── reject (HR) ───────┤
                                                                                       │
              cancel (any pending or approved) ──► CANCELLED   (approved → days refunded)
```

1. **Submit.** The system:
   - counts chargeable **days**: calendar days minus non-working days (the workspace working week: attendance policy, then tenant config, then Mon–Fri) minus [holidays](settings.md). A Fri→Mon request costs 2 days, not 4. `halfDay` takes off half a day and is allowed only on single-day requests;
   - resolves the active policy for the type (workspace-specific first, then tenant default) and enforces every rule in the table below;
   - rejects overlap with the employee's own live requests;
   - sets the starting status: `PENDING_MANAGER` if the employee has a manager, `PENDING_HR` if not. If the policy has `requiresApproval = false`, the request is **approved immediately** and the balance deducted.
   - The manager is notified (`leavePendingManagerApproval`).
2. **Manager stage.** A `team`-scope approver moves it `PENDING_MANAGER → PENDING_HR` and records `managerApprovedBy/At`.
3. **HR stage.** Only an `all`-scope approver (HR/Admin) can move it to `APPROVED`. HR can also approve straight from `PENDING_MANAGER`, skipping the manager. A manager acting on a `PENDING_HR` request is refused.
   - **Nobody decides their own request**, at either stage. Only a Super Admin is exempt, so a workspace with one approver is never stuck.
4. **Approval** checks the balance (balance-tracked types only), then deducts it and writes a `CONSUMPTION` ledger entry, in one transaction. This is the only place balance is checked or leaves an employee's pool, so an employee *can* submit more than they have; the request fails at final approval.
5. **Reject / cancel.** If the request was already approved, a `REVERSAL` ledger entry refunds the days. Rejecting or cancelling twice can't double-refund, because the refund is driven by the ledger, not by the status. People withdraw their own request from *My Leave*, while it waits for a decision or, once approved, until the day it starts. After that only HR (`leave:edit`) can cancel it.
6. **Editing dates** recomputes `days` and re-runs every policy rule. Dates of an approved request can't be changed; cancel it first.
7. **Notifications.** The employee gets an in-app notification and an email on approval or rejection (`sendLeaveApproved` / `sendLeaveRejected`), subject to the workspace's [email notification settings](settings.md). A rejection doesn't carry the approver's reason, because there is no field to record one.

### Balance tracking
A type is only checked against a balance when its policy grants a standing entitlement. `ON_REQUEST` types and types with no policy are **not** balance-gated. A balance row created on first use is seeded with an estimate: `UPFRONT` gets `maxBalance`; `MONTHLY` gets `accrualRate × months elapsed` this year.

## Business rules
| Rule | Message |
|---|---|
| End date on or after start date | `End date must be on or after start date` |
| Range must contain a working day | `This range contains no working days — it falls entirely on weekends or holidays` |
| Half-day only for single-day requests | `Half-day leave can only be requested for single-day periods…` |
| Type must be active | `<Type> is not currently available` |
| Employment-type eligibility | `<Type> is not available to contract employees` |
| Department eligibility | `<Type> is not available to your department` |
| Waiting period / minimum tenure, measured at the leave start date | `<Type> becomes available after N month(s) of service — you will have M month(s) on the requested start date` |
| Advance notice | `<Type> must be requested at least N day(s) in advance` |
| Per-request cap | `<Type> allows at most N day(s) per request` |
| Supporting document | `<Type> of N day(s) or more requires a supporting document` |
| Concurrency cap | `<Type> is capped at N employee(s) on leave at once — M already booked over these dates` |
| No overlapping requests | `You already have leave booked from … to … — cancel it first to change these dates` |
| Sufficient balance, checked at final approval | `Insufficient leave balance — N day(s) remaining, M requested` |
| Only HR acts after the manager stage | `This request has already moved to HR review — only HR can act on it now` |
| Leave that has started can't be handed back by the person on it | `This leave has already started — ask HR to cancel it` |
| Approved dates are locked | `Cancel this request before changing the dates of an approved leave` |
| Balance: `used ≤ allocated + carryOver`; no negatives | `Used (x) cannot exceed allocated + carryover (y)` |
| Balance "used" can't be edited once ledger entries exist | `Used leave cannot be edited while ledger entries exist; approve or reverse the related leave request` |
| Leave type code and name are unique and required | `A leave type with this code already exists` |

- **Adjusting a balance** — HR opens *Adjust* on a row of the Balances tab to change the days allocated and carried over. Days used come from the ledger and aren't editable.
- **Leave types and policies** — a type's code and a policy's leave type and workspace scope are fixed once saved. Policy numbers can't be negative and paid percent can't exceed 100 (`Accrual rate must be zero or more`, `Paid percent must be 100 or less`).

## Permissions
<!-- BEGIN:defaults leave -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `leave` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team); create (own) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

- Leave **types** and **policies**: anyone signed in can read them; writes require `settings:edit`.
- Leave **balances**: read `leave:view`, write `leave:edit`, delete `leave:delete`. Row scope applies.
- **Sensitive fields:** Reason, Supporting Document. Other catalog fields: Leave Type, Start Date, End Date, Days, Approver, Status.

## Endpoints
<!-- BEGIN:endpoints leave,leave-types,leave-policies,leave-balances -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/leave` | `leave:view` |
| GET | `/api/leave/:id` | `leave:view` |
| POST | `/api/leave` | `leave:create` |
| POST | `/api/leave/bulk` | any of `leave:edit`, `leave:delete` |
| POST | `/api/leave/:id/cancel` | any of `leave:create`, `leave:edit` |
| PATCH | `/api/leave/:id` | any of `leave:edit`, `leave:approve` |
| PUT | `/api/leave/:id` | any of `leave:edit`, `leave:approve` |
| DELETE | `/api/leave/:id` | `leave:delete` |
| GET | `/api/leave-types` | Any signed-in user |
| GET | `/api/leave-types/:id` | Any signed-in user |
| POST | `/api/leave-types` | `settings:edit` |
| POST | `/api/leave-types/bulk` | `settings:edit` |
| PATCH | `/api/leave-types/:id` | `settings:edit` |
| PUT | `/api/leave-types/:id` | `settings:edit` |
| DELETE | `/api/leave-types/:id` | `settings:edit` |
| GET | `/api/leave-policies` | Any signed-in user |
| GET | `/api/leave-policies/:id` | Any signed-in user |
| POST | `/api/leave-policies` | `settings:edit` |
| POST | `/api/leave-policies/bulk` | `settings:edit` |
| POST | `/api/leave-policies/:id/duplicate` | `settings:edit` |
| PATCH | `/api/leave-policies/:id` | `settings:edit` |
| PUT | `/api/leave-policies/:id` | `settings:edit` |
| DELETE | `/api/leave-policies/:id` | `settings:edit` |
| GET | `/api/employee-leave-balances` | `leave:view` |
| GET | `/api/employee-leave-balances/:id` | `leave:view` |
| POST | `/api/employee-leave-balances` | `leave:edit` |
| POST | `/api/employee-leave-balances/bulk` | `leave:delete` |
| PATCH | `/api/employee-leave-balances/:id` | `leave:edit` |
| PUT | `/api/employee-leave-balances/:id` | `leave:edit` |
| DELETE | `/api/employee-leave-balances/:id` | `leave:delete` |
<!-- END:endpoints -->

## Known gaps
- **No scheduled accrual, carry-over or expiry.** `MONTHLY` accrual is only estimated when a balance row is first created; nothing recalculates it each month. `carryOverLimit` and `carryOverExpiryMonths` are stored, but no year-end job carries balances over or expires them. HR adjusts balances by hand.
- Approved leave doesn't set the day's attendance status to `ON_LEAVE`.

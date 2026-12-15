# Expenses

**RBAC module:** `expense` (categories gated by `settings:edit`) · **Feature flag:** `expenses` · **UI:** Compensation → Expenses (`/expenses`)

## Purpose
Employees claim back money they spent on company business. Managers or finance approve or reject each claim, and approved claims are marked reimbursed once paid.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Submits claims for **themselves**, attaches receipts and sees their history. Can **edit or withdraw their own claim while it is pending** (needs only `expense:create`). |
| **People Manager** | Sees their team's claims and approves or rejects them (`expense:approve` at `team`). |
| **HR Manager / Finance** | Sees all claims, approves, rejects, marks reimbursed, views spend analytics. |
| **Settings admin** (`settings:edit`) | Maintains the expense category list. |

## Key concepts
- **Expense** — one row per claim (no claim/line-item split): category, amount (stored in cents), currency, date, merchant, description, project, receipt (`hasReceipt`, `receiptUrl`), status.
- **Expense category** — tenant-wide master data with a unique `code` and a name (e.g. Travel, Meals). Anyone signed in can read the list.
- **Receipts** are uploaded first through `POST /api/uploads`, then referenced from the claim.

## Workflow

```
PENDING ──approve──► APPROVED ──reimburse──► REIMBURSED
   └─────reject────► REJECTED
```

1. **Submit** — `POST /api/expenses` (`expense:create`). A user whose `create` scope is only `own` can create claims for themselves only (`You can only create expenses for yourself`). Managers and HR with wider scope can file on someone's behalf.
2. **Edit or withdraw** — only while `PENDING` (`Only pending expenses can be edited` / `A claim can only be withdrawn while it is pending`). The claimant may change or withdraw their own claim; anyone else needs `expense:edit` / `expense:delete` covering the claim's owner (otherwise `404`). A claim can't be moved to another employee. An edit sends only the fields that changed. The status can't be changed through a normal edit; it must go through the dedicated endpoints (`Status transitions must use dedicated approval endpoints (/approve, /reject, /reimburse)`).
3. **Decide** — `POST /api/expenses/:id/approve` or `/reject` (`expense:approve`). Allowed transitions are listed above; anything else is refused (`Cannot transition expense from REJECTED to APPROVED`).
4. **Notify** — the manager gets an in-app notice when a claim is filed. If their role can't approve claims, whoever approves for the whole company is told instead. On approve, reject or reimburse the employee gets one too, and on approve or reject also an expense-decision email (subject to [email settings](settings.md)).
5. **Reimburse** — `POST /api/expenses/:id/reimburse` (`expense:approve`) once the money is paid. `REJECTED` and `REIMBURSED` are final.

**Who may decide.** Approve, reject and reimburse require the claim's owner to be inside the decider's `expense:approve` scope (a People Manager decides only for their team; a claim outside it answers 404), and nobody except a Super Admin may decide their own claim (403).

### Analytics
`GET /api/expenses/analytics` returns totals by category and counts by status for the claims the caller can see.

## Business rules
| Rule | Message |
|---|---|
| Category, date and employee are required; category must exist | `Category is required` / `Expense category not found` |
| Amount must be numeric and greater than zero | `Amount must be greater than zero` |
| Own-scope users create only for themselves | `You can only create expenses for yourself` |
| Only pending claims are editable | `Only pending expenses can be edited` |
| Sequential status transitions only | `Cannot transition expense from X to Y` |
| Category code unique and required | `A category with this code already exists` |

- **Categories** — HR adds, renames, reorders and deactivates them. A code is unique. Claims can't use an inactive category from the form.

## Permissions
<!-- BEGIN:defaults expense -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `expense` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team); create (own) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Amount. Other catalog fields: Category, Date, Merchant, Description, Receipt, Status.

## Endpoints
<!-- BEGIN:endpoints expenses -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/expenses/categories` | Any signed-in user |
| POST | `/api/expenses/categories` | `settings:edit` |
| GET | `/api/expenses/categories/:id` | Any signed-in user |
| PATCH | `/api/expenses/categories/:id` | `settings:edit` |
| DELETE | `/api/expenses/categories/:id` | `settings:edit` |
| GET | `/api/expenses/analytics` | `expense:view` |
| GET | `/api/expenses` | `expense:view` |
| GET | `/api/expenses/:id` | `expense:view` |
| POST | `/api/expenses` | `expense:create` |
| POST | `/api/expenses/bulk` | `expense:delete` |
| PATCH | `/api/expenses/:id` | any of `expense:edit`, `expense:create` |
| PUT | `/api/expenses/:id` | any of `expense:edit`, `expense:create` |
| DELETE | `/api/expenses/:id` | any of `expense:delete`, `expense:create` |
| POST | `/api/expenses/:id/approve` | `expense:approve` |
| POST | `/api/expenses/:id/reject` | `expense:approve` |
| POST | `/api/expenses/:id/reimburse` | `expense:approve` |
<!-- END:endpoints -->

## Known gaps
- No spending limits, per-category policy or multi-level approval.
- No reason field on rejection.
- Reimbursement isn't linked to [Payroll](payroll.md); it's a manual status.

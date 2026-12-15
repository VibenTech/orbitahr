# Payroll

**RBAC module:** `payroll` (pay-head catalog writes gated by `settings:edit`) · **Feature flag:** `payroll` · **UI:** Compensation → Payroll (`/payroll`)

## Purpose
Calculates and pays salaries. HR defines **what** an employee is paid (compensation + salary structure) and **how** each pay head is calculated (payroll components, tax schemes). A **payroll run** then turns that into one payslip per employee for a period, which moves through approval to paid.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Views and downloads **their own** payslips (`payroll:view` at `own`). |
| **People Manager** | Views their team's payroll rows (`payroll:view` at `team`). |
| **HR Manager** | Maintains compensation, structures and tax schemes. Creates, generates and approves runs, marks them paid, exports. |
| **Finance** (a custom role with `payroll` view/create/edit/approve/export at `all`) | The same payroll work as HR. Without `settings:edit` the component catalog is view-only. |
| **Super Admin** | Everything, including deleting draft runs and changing their own pay. |
| **Settings admin** (`settings:edit`) | Maintains the payroll component (pay-head) catalog. |

## Building blocks
| Object | Scope | Purpose |
|---|---|---|
| **Payroll component** (pay head) | Tenant-wide | `code`, name, **type** (`EARNING`, `DEDUCTION`, `TAX`, `EMPLOYER_CONTRIBUTION`) and **calculation** (`FIXED`, `PERCENT_OF_BASE`, `FORMULA`, `PROGRESSIVE`). Codes are unique, and a deleted code can be reused (the old row is revived). |
| **Tax scheme** | Workspace | Progressive bracket table (lower/upper bound, rate %, flat exemption) used by `PROGRESSIVE` components such as income tax. |
| **Salary structure** | Workspace | A named template of components with per-structure amounts, percentages or formulas, e.g. "Basic 60 %, HRA 24 %, Transport 220 fixed". |
| **Employee compensation** | Per employee, effective-dated | **The input payroll reads**: base salary, pay frequency (`MONTHLY`, `SEMI_MONTHLY`, `BIWEEKLY`, `WEEKLY`), currency, structure and per-employee component overrides. Only **one open row** (no `effectiveTo`) per employee. Creating a new one closes the previous one and keeps its structure, currency and overrides unless new ones are sent. |
| **Salary revision** | Per employee | Human-readable raise/adjustment log. Recording a revision **also** opens a new compensation row in the same transaction, carrying over structure, frequency, currency and overrides, so an approved raise always reaches the payslip. |
| **Payroll run** | Workspace | A batch for one `period`, type `MONTHLY` or `OFF_CYCLE`. Holds payroll items (payslips) and component lines. |

`Employee.salary` on the employee record is a legacy fallback only. Payroll reads `EmployeeCompensation`.

## Run lifecycle

```
DRAFT ──generate──► PROCESSING ──approve──► APPROVED ──mark paid──► PAID
                        │
                        └──reopen──► DRAFT   (regenerate to rebuild payslips)
```

| Transition | Endpoint | Permission |
|---|---|---|
| Create run (DRAFT) | `POST /api/payroll` | `payroll:create` |
| Generate payslips (DRAFT → PROCESSING) | `POST /api/payroll/:id/generate` | `payroll:edit` |
| Reopen (PROCESSING → DRAFT) | `POST /api/payroll/:id/reopen` | `payroll:edit` |
| Approve (PROCESSING → APPROVED) | `POST /api/payroll/:id/approve` | `payroll:approve` |
| Mark paid (APPROVED → PAID) | `POST /api/payroll/:id/mark-paid` | `payroll:approve` |
| Delete (DRAFT only) | `DELETE /api/payroll/:id` | `payroll:delete` |

Transitions are strictly sequential. Anything else is refused (`Cannot transition payroll run from APPROVED to DRAFT`). A `PAID` run is final.

## How generation calculates a payslip
For each **ACTIVE**, non-deleted employee whose employment type isn't `CONTRACT`:
1. Load their open compensation. **No compensation → no payslip** (the employee is skipped).
2. Walk the structure's components in sort order. A per-employee override beats the structure value, which beats the component default.
   - `FIXED` uses the configured amount. A fixed **earning** with no amount anywhere **fails the run**, except for the component coded `basic`, which mirrors the base salary.
   - `PERCENT_OF_BASE` = base salary × %.
   - `PROGRESSIVE` = annual tax on (base × periods per year) through the tax scheme's brackets, ÷ periods per year.
   - `FORMULA` = an expression such as `base * 0.1 + 500`. It can reference `base`, `periods`, `gross` (earnings so far) and the code of any component listed *before* it. A broken formula fails the run with the component named.
3. `gross = Σ earnings` (or the base salary when the structure has no earnings).
4. `net = gross − Σ (DEDUCTION + TAX)`, floored at 0. `EMPLOYER_CONTRIBUTION` is a company cost and **never** reduces net pay.
5. Amounts are stored in cents, rounded so component lines add up exactly to the totals.

Further rules:
- **A run is single-currency.** If the workspace's employees are paid in more than one currency, generation refuses the run (`This workspace pays employees in more than one currency (…)`).
- Generation is guarded against double-processing (`Payroll run is already being generated or is no longer a draft`). Regenerating replaces all previous items.

## Payslips
- `GET /api/payroll/items/:itemId/payslip` returns the slip; `…/payslip.pdf` streams a one-page A4 PDF of exactly what was stored at generation time. Downloads are written to the audit log.
- Row scope applies. An employee can open only their own slip; anyone else's returns **404** so its existence isn't revealed.
- Employees and managers see a payslip only once its run is `APPROVED` or `PAID`; while the run is `DRAFT`/`PROCESSING` only workspace-wide payroll viewers (HR/finance) can open it, and the run itself is left out of everyone else's list.
- Compensation is resolved **as of the run's `runDate`** (default: the day the run is created), so a raise effective later in the month only applies to runs dated on or after it.
- Field rules apply. A role with hidden payroll fields gets them stripped, and may be refused the PDF if gross, deductions or net pay is hidden (`Your field permissions do not allow downloading this payslip`). If only the bank account is hidden, the PDF prints `Hidden` in its place. People Managers can't see their reports' bank accounts by default.
- `GET /api/payroll/:id/export` (`payroll:export`) is a CSV of every payslip in the run that the caller can see.

## Business rules
| Rule | Message |
|---|---|
| Period is required; type is `MONTHLY` or `OFF_CYCLE` | `Period is required` / `type must be MONTHLY or OFF_CYCLE` |
| Only draft runs can be generated or deleted | `Only draft runs can be generated` / `Only draft runs can be deleted` |
| Status changes go through the dedicated endpoints | `Use POST /api/payroll/:id/generate to process a payroll run` |
| Fixed earnings need an amount | `Component "X" is a fixed earning with no amount configured…` |
| `FORMULA` components need a formula | `A formula is required for FORMULA components` |
| `PROGRESSIVE` components need a tax scheme | `taxSchemeId is required for PROGRESSIVE components` |
| Components used by a structure can't be deleted | `Cannot delete component(s) in use by a salary structure: … Deactivate them instead.` |
| Tax brackets: rate 0–100 %, upper > lower, no gaps or overlaps | `Each bracket's rate must be from 0 to 100%` / `Each bracket must start where the one before it ends` |
| One run per period and type (letter case ignored) | `A monthly run for March 2027 already exists` |
| Nobody but a Super Admin changes their own pay, by compensation, revision or employee record | `You cannot change your own pay` |
| Compensation: base salary > 0; only the open record is editable | `Base salary must be greater than zero` / `Only the current (open) compensation record can be edited — create a new one to revise it` |
| Salary revision: salary > 0; can't predate the latest revision | `Effective date cannot be before the latest salary revision` |

- A draft run's details can be edited; once generated, reopen it first.
- Deleting a draft frees its period for a new run.
- **Mark paid** asks for confirmation first: it is final.
- Salary revisions follow the caller's `payroll` scope, so someone who sees only their own pay can't read anyone else's raises.
- Tax brackets are edited from Payroll → Tax (`payroll:edit`). A change applies the next time a run is generated; existing payslips keep their figures.
- Component amounts can't be negative and percentages stay within 0–100.

## Permissions
<!-- BEGIN:defaults payroll -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `payroll` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Base Salary, Allowances, Bonus, Deductions, Net Pay, Bank Account, Tax ID. Other catalog fields: Period, Status.

## Endpoints
<!-- BEGIN:endpoints payroll,payroll-components,salary-structures,employee-compensation,tax-schemes,salaryRevision -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/payroll` | `payroll:view` |
| GET | `/api/payroll/items/:itemId/payslip` | `payroll:view` |
| GET | `/api/payroll/items/:itemId/payslip.pdf` | `payroll:view` |
| GET | `/api/payroll/:id/export` | `payroll:export` |
| GET | `/api/payroll/:id` | `payroll:view` |
| POST | `/api/payroll` | `payroll:create` |
| DELETE | `/api/payroll/:id` | `payroll:delete` |
| PATCH | `/api/payroll/:id` | any of `payroll:approve`, `payroll:edit` |
| PUT | `/api/payroll/:id` | any of `payroll:approve`, `payroll:edit` |
| POST | `/api/payroll/:id/generate` | `payroll:edit` |
| POST | `/api/payroll/:id/approve` | `payroll:approve` |
| POST | `/api/payroll/:id/mark-paid` | `payroll:approve` |
| POST | `/api/payroll/:id/reopen` | `payroll:edit` |
| GET | `/api/payroll-components` | Any signed-in user |
| GET | `/api/payroll-components/:id` | Any signed-in user |
| POST | `/api/payroll-components` | `settings:edit` |
| POST | `/api/payroll-components/bulk` | `settings:edit` |
| PATCH | `/api/payroll-components/:id` | `settings:edit` |
| PUT | `/api/payroll-components/:id` | `settings:edit` |
| DELETE | `/api/payroll-components/:id` | `settings:edit` |
| GET | `/api/salary-structures` | `payroll:view` |
| GET | `/api/salary-structures/:id` | `payroll:view` |
| POST | `/api/salary-structures` | `payroll:edit` |
| PATCH | `/api/salary-structures/:id` | `payroll:edit` |
| PUT | `/api/salary-structures/:id` | `payroll:edit` |
| PUT | `/api/salary-structures/:id/components` | `payroll:edit` |
| DELETE | `/api/salary-structures/:id` | `payroll:delete` |
| GET | `/api/employee-compensation` | `payroll:view` |
| GET | `/api/employee-compensation/:id` | `payroll:view` |
| POST | `/api/employee-compensation` | `payroll:edit` |
| PATCH | `/api/employee-compensation/:id` | `payroll:edit` |
| PUT | `/api/employee-compensation/:id` | `payroll:edit` |
| GET | `/api/tax-schemes` | `payroll:view` |
| GET | `/api/tax-schemes/:id` | `payroll:view` |
| POST | `/api/tax-schemes` | `payroll:edit` |
| PATCH | `/api/tax-schemes/:id` | `payroll:edit` |
| PUT | `/api/tax-schemes/:id` | `payroll:edit` |
| PUT | `/api/tax-schemes/:id/brackets` | `payroll:edit` |
| DELETE | `/api/tax-schemes/:id` | `payroll:delete` |
| GET | `/api/salary-revisions` | `payroll:view` |
| POST | `/api/salary-revisions` | `payroll:edit` |
<!-- END:endpoints -->

## Known gaps
- Payslips aren't emailed. A `payslipReady` notification template exists but nothing calls it.
- Attendance, unpaid leave and overtime don't feed into payroll automatically. Add them as components or overrides.
- Contract employees are always excluded from runs.

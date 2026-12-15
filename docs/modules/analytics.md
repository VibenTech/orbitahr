# Analytics

**RBAC module:** `analytics` · **Feature flag:** `analytics` · **UI:** Overview → Analytics (`/analytics`)

## Purpose
Cross-module HR reporting for leadership and HR: headcount, hiring, attrition, tenure, recruitment funnel and payroll cost, with trends over time.

## Actors
| Actor | What they do |
|---|---|
| **HR Manager / leadership** | View analytics, export. |
| **Department lead** (a custom role with `analytics:view` at `department`, such as Director) | Views the same page for their own department only. |
| **Super Admin** | Same as HR Manager. |

Employees and People Managers have no access by default.

## How it works
- There's **no analytics table**. Every figure is computed on request from employees, departments, jobs, applications and payroll runs.
- **Historical trends** (headcount, hires, exits, tenure) are rebuilt from each employee's **start and end dates**, not from their current status. That's how one query can answer "what was headcount each month for the last year".
- **Money is never added across currencies.** Average pay (annual base, from the open compensation record) and payroll cost by department give one figure per currency, the Compensation tab draws one chart per currency, and exports have one column per currency. The Payroll Cost KPI is the latest run, compared only with runs in the same currency.
- **Scope applies to every figure.** Below `all`, headcount, trends, pay and payroll cost cover only the employees within the viewer's reach. Payroll cost is then added up from their payslips instead of the run's totals. Open roles and applicants cover the viewer's department at `department` scope, and are empty at `team` or `own`. The department filter is hidden, and asking the API for another department returns nothing. HR's own filters narrow payroll cost the same way.
- `GET /api/analytics/summary` returns the full dashboard payload. `GET /api/analytics/export` (`analytics:export`) downloads it.

## Permissions
<!-- BEGIN:defaults analytics -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `analytics` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Metric, Value, Trend, Department, Period.

## Endpoints
<!-- BEGIN:endpoints analytics -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/analytics/summary` | `analytics:view` |
| GET | `/api/analytics/export` | `analytics:export` |
<!-- END:endpoints -->

## Known gaps
- Exits are only visible in trends if the employee has an `endDate`. [Offboarding](offboarding.md) sets it on completion; employees terminated some other way may be missing from attrition.

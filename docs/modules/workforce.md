# Workforce Planning

**RBAC module:** `workforce` · **Feature flag:** `workforce` · **UI:** Talent → Workforce Planning (`/workforce`)

## Purpose
Helps leadership plan headcount and cost: the current shape of the organisation, capacity, forecasts and budget, plus saved **what-if scenarios** (e.g. "Grow Engineering by 10 in H2").

## Actors
| Actor | What they do |
|---|---|
| **HR Manager / finance / leadership** | Views the planning dashboards, creates and compares scenarios. |
| **Department lead** (a custom role with `workforce:view` at `department`, such as Director) | Views the dashboards for their own department. No scenarios. |
| **Super Admin** | Everything. |

Employees and People Managers have no access by default.

## How it works
Only **scenarios** are stored. Every other view is **computed live** from employees, departments and open jobs; there's no separate headcount or budget table.

| View | Endpoint | Based on |
|---|---|---|
| Overview | `GET /api/workforce/overview` | Headline numbers. |
| Headcount | `GET /api/workforce/headcount` | Employees by department. |
| Capacity | `GET /api/workforce/capacity` | Current staff vs planned / open requisitions. |
| Forecast | `GET /api/workforce/forecast` | Projection from current headcount and open jobs. |
| Budget | `GET /api/workforce/budget` | Salary cost by department, from each person's open compensation (annualised). Terminated employees aren't counted. |

**Scenario** — name (required), type, target headcount, budget (cents), timeframe, notes. Scenarios can be created, edited, duplicated and bulk-deleted.

## Scope
- Below `all`, every view covers only the employees within the viewer's reach, and open roles of their department. *Planned* is then today's headcount plus those open roles.
- Scenarios plan the whole company, so they need `all` scope; anyone else gets `Scenarios cover the whole company, and your role is limited to part of it`, and the tab is hidden.
- A role that hides the Budget field gets no money: the Budget tab is hidden and refused, and the overview leaves out total and per-head cost.

## Validation
Scenario target headcount must be a whole number, zero or more; budget zero or more.

## Permissions
<!-- BEGIN:defaults workforce -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `workforce` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Budget. Other catalog fields: Department, Current Headcount, Planned Headcount, Open Reqs.

## Endpoints
<!-- BEGIN:endpoints workforce -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/workforce/overview` | `workforce:view` |
| GET | `/api/workforce/headcount` | `workforce:view` |
| GET | `/api/workforce/capacity` | `workforce:view` |
| GET | `/api/workforce/forecast` | `workforce:view` |
| GET | `/api/workforce/budget` | `workforce:view` |
| POST | `/api/workforce/bulk` | `workforce:delete` |
| GET | `/api/workforce` | `workforce:view` |
| GET | `/api/workforce/:id` | `workforce:view` |
| POST | `/api/workforce` | `workforce:create` |
| POST | `/api/workforce/:id/duplicate` | `workforce:create` |
| PATCH | `/api/workforce/:id` | `workforce:edit` |
| PUT | `/api/workforce/:id` | `workforce:edit` |
| DELETE | `/api/workforce/:id` | `workforce:delete` |
<!-- END:endpoints -->

## Known gaps
- Scenarios are saved notes; they don't change the computed views or create jobs.

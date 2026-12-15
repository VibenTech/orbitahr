# Benefits & Perks

**RBAC module:** `benefits` · **Feature flag:** `benefits` · **UI:** Compensation → Benefits (`/benefits`)

## Purpose
Publishes the benefit plans a workspace offers (health, dental, retirement…) and records which employees are enrolled in which plans. **Perks** are simpler showcase items (gym membership, meal allowance) with no enrollment.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Sees plans and their own enrollments; enrolls **themselves**; cancels their own enrollment. |
| **People Manager** | Sees their team's enrollments (`benefits:view` at `team`). |
| **HR Manager** | Creates and edits plans and perks, manages anyone's enrollment, sees cost analytics. |
| **Super Admin** | Everything, including delete. |

## Key concepts
| Object | Fields |
|---|---|
| **Benefit plan** | Name, type, provider, tier, monthly premium (cents), coverage amount, description, active flag. |
| **Enrollment** | Plan, employee, number of dependents, effective date, end date, status `PENDING` / `ACTIVE` / `CANCELLED`. |
| **Perk** | Name, value label, description, display tone and icon, active flag. |

## Workflows
- **Publish a plan** — HR creates it with name, type, non-negative premium and coverage.
- **Enroll** — `POST /api/benefit-enrollments`. Any benefits viewer may enroll **themselves** (the route accepts `benefits:view` or `benefits:create`); enrolling someone else needs `benefits:create` at team scope or wider (`You can only enroll yourself`). Only active plans can be joined (`Benefit plan not found or inactive`).
- **Cancel** — `PATCH /api/benefit-enrollments/:id` with `status: CANCELLED`. An employee can cancel only their own enrollment (`You can only cancel your own enrollment`). Status changes other than cancellation aren't supported through this route.
- **Cost analytics** — `GET /api/benefits/analytics/cost` aggregates premium cost across active enrollments.

- **Perks** — HR adds and edits them; a perk always needs a name.

## Business rules
| Rule | Message |
|---|---|
| Plan name and type required | `Plan name is required` / `Plan type is required` |
| Premium, coverage and dependents are non-negative | `Premium must be a non-negative number` |
| Effective date must be valid | `Effective date must be a valid date` |
| Enrolment counts on plans cover only the people the viewer may see (`benefits:view` scope) | — |
| Enrolling someone again in the same plan replaces their enrolment; dependents left blank stay as they were | — |
| Self-service enroll/cancel only for yourself | `You can only enroll yourself` / `You can only cancel your own enrollment` |

## Permissions
<!-- BEGIN:defaults benefits -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `benefits` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Premium. Other catalog fields: Plan Name, Provider, Tier, Coverage, Enrolled Count.

## Endpoints
<!-- BEGIN:endpoints benefits,benefit-enrollments,perks -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/benefits/analytics/cost` | `benefits:view` |
| GET | `/api/benefits` | `benefits:view` |
| GET | `/api/benefits/:id` | `benefits:view` |
| POST | `/api/benefits` | `benefits:create` |
| POST | `/api/benefits/bulk` | `benefits:delete` |
| PATCH | `/api/benefits/:id` | `benefits:edit` |
| PUT | `/api/benefits/:id` | `benefits:edit` |
| DELETE | `/api/benefits/:id` | `benefits:delete` |
| GET | `/api/benefit-enrollments` | `benefits:view` |
| POST | `/api/benefit-enrollments` | any of `benefits:create`, `benefits:view` |
| PATCH | `/api/benefit-enrollments/:id` | any of `benefits:edit`, `benefits:view` |
| PUT | `/api/benefit-enrollments/:id` | any of `benefits:edit`, `benefits:view` |
| DELETE | `/api/benefit-enrollments/:id` | any of `benefits:delete`, `benefits:view` |
| GET | `/api/perks` | `benefits:view` |
| POST | `/api/perks` | `benefits:create` |
| POST | `/api/perks/bulk` | `benefits:delete` |
| GET | `/api/perks/:id` | `benefits:view` |
| PATCH | `/api/perks/:id` | `benefits:edit` |
| PUT | `/api/perks/:id` | `benefits:edit` |
| DELETE | `/api/perks/:id` | `benefits:delete` |
<!-- END:endpoints -->

## Known gaps
- Deliberately minimal scope: no carriers, deductibles or co-pays, open-enrollment windows, COBRA/ACA reporting or carrier sync.
- Premiums aren't deducted through [Payroll](payroll.md) automatically.

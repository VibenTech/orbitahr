# Succession Planning

**RBAC module:** `succession` · **Feature flag:** `succession` · **UI:** Talent → Succession Planning (`/succession`)

## Purpose
Identifies **key roles** whose loss would hurt the business, tracks who could step into each, and how soon, so leadership can see where the bench is thin.

## Actors
| Actor | What they do |
|---|---|
| **HR Manager / leadership** | Defines key roles, adds successors, reviews risk and pipelines. |
| **Super Admin** | Everything, including delete. |

Employees and People Managers have no `succession` access by default. Succession data is confidential.

## Key concepts
- **Key role (succession plan)** — code, role title, current holder, department, **risk level** (`LOW`/`MEDIUM`/`HIGH`), risk score and reason, mitigation steps, last-reviewed date, notes, plus a derived **readiness**.
- **Successor (candidate)** — an employee placed in a **readiness lane** (`READY_NOW`, `ONE_TO_TWO_YEARS`, `THREE_TO_FIVE_YEARS`) with a readiness percentage.
- **Plan readiness** is derived from the **best (soonest) successor**. A role with no successors is `NO_SUCCESSOR`. It's recomputed on every successor change.

## Views
| View | Endpoint | What it shows |
|---|---|---|
| Key roles | `GET /api/succession` | Flat list with derived readiness and top successor. |
| Pipelines | `GET /api/succession/pipelines` | Successors grouped by readiness lane. |
| Risk | `GET /api/succession/risk` | Roles ranked by risk, with mitigation. |
| Bench | `GET /api/succession/bench` | Bench strength, using the 9-box ratings from [Performance → Calibration](performance.md). |

## Business rules
- Risk score is 0–100. The current holder of a key role can't be added as its own successor, and a successor can't be added twice.
| Rule | Message |
|---|---|
| A key role needs a role title | `Key role is required` |
| A successor needs an existing employee and key role | `Employee not found` / `Key role not found` |
| An employee can be a successor for a given role only once | `This employee is already a successor for this role` |

- **Mark reviewed** stamps the role's last-reviewed date. Mitigation steps are listed on the plan itself.

## Permissions
<!-- BEGIN:defaults succession -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `succession` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Risk Level. Other catalog fields: Key Role, Current Holder, Successor, Readiness.

Successors are added or removed with `succession:edit`, not `create`/`delete`.

## Endpoints
<!-- BEGIN:endpoints succession,succession-candidates -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/succession/pipelines` | `succession:view` |
| GET | `/api/succession/bench` | `succession:view` |
| GET | `/api/succession/risk` | `succession:view` |
| GET | `/api/succession` | `succession:view` |
| GET | `/api/succession/:id` | `succession:view` |
| POST | `/api/succession` | `succession:create` |
| POST | `/api/succession/bulk` | `succession:delete` |
| POST | `/api/succession/:id/duplicate` | `succession:create` |
| PATCH | `/api/succession/:id` | `succession:edit` |
| PUT | `/api/succession/:id` | `succession:edit` |
| DELETE | `/api/succession/:id` | `succession:delete` |
| GET | `/api/succession-candidates` | `succession:view` |
| GET | `/api/succession-candidates/:id` | `succession:view` |
| POST | `/api/succession-candidates` | `succession:edit` |
| PATCH | `/api/succession-candidates/:id` | `succession:edit` |
| PUT | `/api/succession-candidates/:id` | `succession:edit` |
| DELETE | `/api/succession-candidates/:id` | `succession:edit` |
<!-- END:endpoints -->

# Disciplinary

**RBAC module:** `disciplinary` · **Feature flag:** `disciplinary` · **UI:** Talent → Disciplinary (`/disciplinary`)

## Purpose
Records workplace incidents and the formal actions taken (warnings, suspensions…), and publishes the disciplinary **policies** that define the steps HR follows.

## Actors
| Actor | What they do |
|---|---|
| **HR Manager** | Opens cases, investigates, records actions and resolutions, maintains policies. |
| **Super Admin** | Everything, including delete. |
| **Affected employee** | Gets an in-app notification when an action is issued. Has no access to the module by default. |

## Key concepts
- **Case** — auto-numbered **`DISC-<year>-<n>`**. Employee, type (e.g. verbal warning, written warning, suspension), **severity** (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), **status** (`ACTIVE`, `RESOLVED`, `APPEALED`, `WITHDRAWN`), reported date, action date, issued by, investigator, description, notes, resolution, resolved-at.
- **Policy** — name, category, version, summary and an ordered list of **steps** (e.g. verbal → written → final warning → termination).

## Workflow
- Every route is limited to the caller's workspace and `disciplinary` scope. Nobody can open or handle a case about themselves, the investigator can't be the subject, the reported date can't be in the future, and reopening or appealing clears the resolution date.
1. **Open a case** — `POST /api/disciplinary`. The case number is generated, and the employee is notified (`disciplinaryActionIssued`).
2. **Investigate and act** — update status, reported date, description, action date, investigator, notes. Edits get the same checks as opening a case. An appealed case can be resolved or, if the appeal is upheld, withdrawn.
3. **Close** — set `RESOLVED` with a resolution, `WITHDRAWN`, or `APPEALED` when contested.
4. **Stats** — `GET /api/disciplinary/stats` returns open cases, cases resolved in the last 90 days, cases by type over the last 90 days, and resolution times.

**Field-level write control.** Narrative fields (description, notes, resolution) are grouped under the catalog's *Type* field. A role without that field can't write them (`Not permitted to edit: …`).

- The investigator is chosen from colleagues in the workspace. Policies can be edited after they're published.

## Permissions
<!-- BEGIN:defaults disciplinary -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `disciplinary` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Type, Severity. Other catalog fields: Case ID, Employee, Status, Investigator.

## Endpoints
<!-- BEGIN:endpoints disciplinary,disciplinary-policies -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/disciplinary` | `disciplinary:view` |
| GET | `/api/disciplinary/stats` | `disciplinary:view` |
| GET | `/api/disciplinary/:id` | `disciplinary:view` |
| POST | `/api/disciplinary` | `disciplinary:create` |
| PATCH | `/api/disciplinary/:id` | `disciplinary:edit` |
| PUT | `/api/disciplinary/:id` | `disciplinary:edit` |
| POST | `/api/disciplinary/bulk` | `disciplinary:delete` |
| DELETE | `/api/disciplinary/:id` | `disciplinary:delete` |
| GET | `/api/disciplinary-policies` | `disciplinary:view` |
| POST | `/api/disciplinary-policies` | `disciplinary:create` |
| POST | `/api/disciplinary-policies/bulk` | `disciplinary:delete` |
| GET | `/api/disciplinary-policies/:id` | `disciplinary:view` |
| PATCH | `/api/disciplinary-policies/:id` | `disciplinary:edit` |
| PUT | `/api/disciplinary-policies/:id` | `disciplinary:edit` |
| DELETE | `/api/disciplinary-policies/:id` | `disciplinary:delete` |
<!-- END:endpoints -->

## Known gaps
- Policies are reference documents; their steps aren't linked to cases or enforced in order.
- The employee can't see or acknowledge their own case in the app by default.

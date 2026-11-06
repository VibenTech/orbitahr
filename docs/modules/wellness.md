# Wellness

**RBAC module:** `wellness` · **Feature flag:** `wellness` · **UI:** Talent → Wellness (`/wellness`)

## Purpose
Runs wellbeing programmes (step challenges, mindfulness, fitness…) that employees join, with participation scores, streaks and leaderboards.

## Actors
| Actor | What they do |
|---|---|
| **HR / people team** | Creates and runs programmes, watches participation. |
| **Employees** | Join programmes and track their progress, **if** their role holds `wellness:view` and `wellness:create`. |
| **Super Admin** | Everything. |

## Key concepts
- **Programme** — name, type, description, start date, optional end date, duration in weeks, active flag, status `ACTIVE` / `PAUSED` / `ENDED`.
- **Participation** — employee in a programme: score, streak, participation status, last activity, joined date.

## Workflows
1. **Create a programme** — `POST /api/wellness`.
2. **Enroll** — `POST /api/wellness/:id/enroll` enrols the **caller**. They need an employee profile (`You need an employee profile to enroll`) and the programme must be active (`Program not found or inactive`).
3. **Track progress** — `PUT /api/wellness/participation/:participationId` updates score, streak and status.
4. **Insight** — `GET /stats` (programme and participation totals), `GET /participation` (all participations), `GET /:id/leaderboard` (top participants).

## Permissions
<!-- BEGIN:defaults wellness -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `wellness` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Program Name, Type, Participants, Score, Status.

## Endpoints
<!-- BEGIN:endpoints wellness -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/wellness` | `wellness:view` |
| GET | `/api/wellness/stats` | `wellness:view` |
| GET | `/api/wellness/participation` | `wellness:view` |
| GET | `/api/wellness/:id/leaderboard` | `wellness:view` |
| GET | `/api/wellness/:id` | `wellness:view` |
| POST | `/api/wellness` | `wellness:create` |
| PUT | `/api/wellness/:id` | `wellness:edit` |
| DELETE | `/api/wellness/:id` | `wellness:delete` |
| POST | `/api/wellness/:id/enroll` | `wellness:create` |
| PUT | `/api/wellness/participation/:participationId` | `wellness:edit` |
<!-- END:endpoints -->

## Known gaps
- **Missing workspace filters (multi-workspace tenants).** In `routes/wellness.ts`, `GET /stats` counts programmes across every workspace (~line 137). `PUT` and `DELETE /api/wellness/:id` (~310, ~355) and `PUT /participation/:participationId` (~428) look records up by ID only, so they aren't confined to the caller's workspace.
- **Employees can't take part by default.** The default Employee and People Manager roles have no `wellness` grant, and self-enrolment requires `wellness:create`. Grant `wellness:view` and `wellness:create` (at `own`) to the Employee role to make the module self-service.
- Participation scores are entered manually; no device or app integrations feed them.

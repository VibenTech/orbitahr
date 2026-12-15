# Dashboard

**RBAC module:** `dashboard` (layout configuration gated by `settings:*`) · **UI:** Overview → Dashboard (`/`)

## Purpose
The landing page. A grid of **panels** (KPIs, charts, lists, quick actions, the [Time Clock](time-clock.md)) chosen per role, filled from one summary call whose numbers are limited to what the viewer is allowed to see.

## Actors
| Actor | What they see |
|---|---|
| **Employee** | Self-service panels: my attendance, my requests, leave balance, tasks, performance, onboarding, payslip, birthdays, announcements. Every number is about **themselves only**. |
| **People Manager** | Team KPIs: attendance, approvals, projects, performance, onboarding, compensation; who's in today; birthdays. Numbers cover their **team**. |
| **HR Manager / Super Admin** | Organisation KPIs: org health, attendance, payroll, approvals, headcount trend, department overview, recent activity. |
| **Settings admin** | Configures which panels each role sees (`settings:edit`). |

## How it works
1. **Layout.** `GET /api/dashboard/panels` returns the caller's role layout. A layout saved for a role (Settings → Dashboard, `PUT /api/dashboard/panels/:roleId`) wins. Otherwise the default for the canonical role applies (see `apps/tenant-web/src/lib/orbita/panel-config.ts`). A custom role starts from the Employee or People Manager layout, plus approvals, payroll and pay-cost panels where its permissions allow them. Each panel needs an id (`Each panel needs an id`).
2. **Data.** `GET /api/dashboard/summary` (`dashboard:view`) returns one payload for all panels. Every employee-based number is filtered by the viewer's **`dashboard:view` scope** (own / team / department / all). An Employee holds it at `own`, so even if an admin adds an org-wide panel to their layout, the numbers only count that employee.
   - **Pending Approvals** counts only what waits on the viewer: leave, expenses, overtime and leave encashment, without their own requests (nobody but a Super Admin decides their own) and, for a manager, without leave that has already moved on to HR.
   - Each approval type is counted only as far as the viewer may decide it, so someone who approves expenses but not overtime sees no overtime waiting.
   - **Payroll status and monthly pay cost** follow `payroll:view`, not the dashboard's own scope. Pay cost counts active staff only.
   - The numbers are fetched again each time the dashboard opens.
   - **Attendance** counts a half day as turned up (as late if they came in late), not as absent.
   - **Pulse surveys** waiting for an answer show above the panels one at a time, with how many are waiting.
3. **Birthdays** (next 30 days) are deliberately **not** scope-filtered: they're company-social, and include only name, day and avatar.
4. Between full-width panels, the short KPI cards are laid out first, then lists and charts in rows of up to three columns; the configured order is kept within each kind. Panels the user can't use render nothing and the grid closes the gap. *My Onboarding* also hides when the employee has no onboarding in progress. For example, the punch clock is hidden without a `time-clock:create` grant and a linked employee profile.

## Permissions
<!-- BEGIN:defaults dashboard -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `dashboard` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Widgets, Role Configuration (sensitive).

## Endpoints
<!-- BEGIN:endpoints dashboard -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/dashboard/summary` | `dashboard:view` |
| GET | `/api/dashboard/panels` | Any signed-in user |
| GET | `/api/dashboard/panels/:roleId` | `settings:view` |
| PUT | `/api/dashboard/panels/:roleId` | `settings:edit` |
<!-- END:endpoints -->

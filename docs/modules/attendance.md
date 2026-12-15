# Attendance

**RBAC module:** `attendance` · **Feature flag:** `attendance` · **UI:** Time → Attendance (`/attendance`)

## Purpose
Records when each employee worked on each day and derives the facts payroll and managers care about: hours, lateness, early leave, half days and overtime. Attendance arrives from three sources — self-service punches ([Time Clock](time-clock.md)), biometric devices ([Biometric](biometric.md)) and manual entries by HR — and all three produce the same daily record.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Sees their own attendance history. Can add a manual entry for themselves (`attendance:create` at `own` scope). Punches in/out through the Time Clock. |
| **People Manager** | Views their team's attendance and approves or rejects their team's entries. |
| **HR Manager** | Views everyone, creates/edits records for anyone, configures clock-in rules, exports CSV. |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Attendance (daily summary)** — one row per employee per calendar day (`[employeeId, date]`). Holds check-in, check-out, break minutes, computed hours and flags (`isLate`, `lateMinutes`, `isEarly`, `earlyMinutes`, `isHalfDay`, `isOvertime`, `isWeekend`, `isHoliday`, `isRemote`) and a **status**.
- **PunchEvent** — the raw punch log (`CHECK_IN`, `CHECK_OUT`, `BREAK_START`, `BREAK_END`) written by web punches and biometric devices. The daily summary is derived from it.
- **Source** — `WEB`, `BIOMETRIC`, `MOBILE`, `MANUAL`.
- **Attendance policy (clock-in rules)** — one active policy per workspace. Configured in Attendance → *Clock-in rules* or Settings.
- **Expected shift** — the employee's active schedule assignment for that date ([Schedules](schedules.md)); if none, the policy's standard check-in/out; if none, **09:00–17:00**.

### Status values
`PRESENT` · `LATE` · `HALF_DAY` · `ABSENT` · `ON_LEAVE`

## How it works

### Check-in (self-service or device)
1. Employee must have a linked employee record (`No employee record linked to this account`).
2. Policy gates run first:
   - **Allowed sources** — if the policy restricts sources, a punch from any other source is refused (`Check-in from WEB is not allowed by your attendance policy`).
   - **Geofence** — if the policy sets office coordinates and a radius, the browser's location is required and must be within the radius (`You're 840m from the office — check-in requires being within 200m.`).
3. Only one check-in per day (`Already checked in today`).
4. Lateness: `lateMinutes = max(0, minutes after shift start − grace)`. Default grace is **10 minutes**. Status is set to `LATE` if `lateMinutes > 0`, else `PRESENT`. Overnight shifts (start later than end, e.g. 21:00–06:00) are handled so a 00:30 check-in counts against the previous evening's start.
5. The day is also flagged as weekend (policy weekend days, default Sat/Sun) and holiday (workspace [holiday calendar](settings.md)).

### Breaks
Start/end break is allowed only after check-in and before check-out, and only one open break at a time (`You are already on a break`, `You are not currently on a break`). Break minutes are deducted from worked hours.

### Check-out
1. Requires a check-in (`Check in before checking out`) and no prior check-out (`Already checked out today`).
2. Early leave: `earlyMinutes = max(0, shift end − grace − check-out time)` (grace = `graceEarlyLeaveMinutes`, default 10). Not computed for overnight shifts.
3. Hours are recomputed:
   - `totalHours = (check-out − check-in) − break minutes` (a check-out earlier than check-in is treated as the next day).
   - `regularHours = min(totalHours, fullDayHours)` — default full day **8h**.
   - `overtimeHours = max(0, totalHours − overtimeTriggerHours) × overtimeMultiplier` — trigger defaults to the full-day hours, multiplier to **1×**. It is therefore *paid* hours, not clock hours, and the tables label it **Paid OT**.
   - `isHalfDay = totalHours < halfDayUnderHours` — default **4h**. A half day sets status `HALF_DAY`.

### Manual entry
HR (or an employee for themselves, at `own` scope) can create a record with explicit times via `POST /api/attendance`. Times are `HH:mm` or ISO timestamps. If no status is given, it's derived: `HALF_DAY` when under the half-day threshold, else `PRESENT`. The actor's scope is enforced against the target employee (`Access denied: employee out of scope`). The Attendance page shows **Add record** to anyone whose create scope is wider than `own`.

### Approval
Each entry has a separate **approval status** (`PENDING` → `APPROVED` / `REJECTED`). Approvers send `{ status: "APPROVED" }` or `"REJECTED"` to `PATCH /api/attendance/:id`; that needs only `attendance:approve` covering the employee. Any other change (times, `PRESENT`/`ABSENT`…) is an edit and needs `attendance:edit`, so a manager can approve their team's entries without being able to rewrite them.

### Export
`GET /api/attendance/export` streams a CSV of the rows the caller can see (row scope applies). Anyone may export their own rows; a wider export needs `attendance:export` (`Your role cannot export attendance`). Lists return at most **500 rows per page**; the UI warns when a workspace exceeds that.

## Attendance policy settings
| Setting | Effect today |
|---|---|
| Standard check-in / check-out | Fallback shift when no schedule is assigned. |
| Grace late / grace early-leave minutes | Lateness and early-leave tolerance (0–120). |
| Full-day hours, half-day-under hours | Regular hours cap and half-day threshold. |
| Overtime trigger hours, overtime multiplier (1–3×) | Overtime calculation. |
| Allowed sources | Restricts which punch sources are accepted. |
| Geofence (office lat/long, radius) | Requires location within the radius to check in. |
| Working days / weekend days | Weekend flag, and leave day counting ([Leave](leave.md)). |
| Standard break minutes, late/overtime notifications, max late arrivals, probation months | Stored for display/config. |

## Business rules
| Rule | Message |
|---|---|
| One check-in and one check-out per employee per day | `Already checked in today` / `Already checked out today` |
| Check-out and breaks require a prior check-in | `Check in before checking out` / `Check in before starting a break` |
| Only one open break | `You are already on a break` |
| Punch source must be allowed by policy | `Check-in from <source> is not allowed by your attendance policy` |
| Geofenced check-in needs location inside radius | `A valid location is required to check in…` / `You're Nm from the office…` |
| Times must be `HH:mm` or ISO | `<field> is not a valid time — use HH:mm or an ISO timestamp` |
| Break minutes are a non-negative whole number | `Break minutes must be a non-negative whole number` |
| Latitude/longitude ranges | `Latitude must be between -90 and 90` |
| Writes limited to the actor's scope | `Access denied: employee out of scope` |

## Permissions
<!-- BEGIN:defaults attendance -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `attendance` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team); create (own) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Overtime. Other catalog fields: Check-in, Check-out, Hours, Source, Status.

## Endpoints
<!-- BEGIN:endpoints attendance -->
| Method | Path | Required permission |
|---|---|---|
| POST | `/api/attendance/check-in` | `time-clock:create` |
| POST | `/api/attendance/check-out` | `time-clock:create` |
| POST | `/api/attendance/break/start` | `time-clock:create` |
| POST | `/api/attendance/break/end` | `time-clock:create` |
| GET | `/api/attendance/today` | any of `time-clock:create`, `attendance:view` |
| GET | `/api/attendance/policy` | `attendance:view` |
| PUT | `/api/attendance/policy` | any of `attendance:edit`, `settings:edit` |
| GET | `/api/attendance/export` | `attendance:view` |
| GET | `/api/attendance` | `attendance:view` |
| GET | `/api/attendance/:id` | `attendance:view` |
| POST | `/api/attendance` | `attendance:create` |
| POST | `/api/attendance/bulk` | any of `attendance:edit`, `attendance:delete` |
| PATCH | `/api/attendance/:id` | any of `attendance:edit`, `attendance:approve` |
| PUT | `/api/attendance/:id` | any of `attendance:edit`, `attendance:approve` |
| DELETE | `/api/attendance/:id` | `attendance:delete` |
<!-- END:endpoints -->

The punch endpoints in this table (`check-in`, `check-out`, `break/*`, `today`) belong to [Time Clock](time-clock.md).

## Known gaps
- **Stored but not enforced:** auto check-out (`autoCheckoutEnabled`, `autoCheckoutTime`, `autoCheckoutAfterHours`), auto-absent (`autoAbsentHours`), the access window (`accessWindowStart/End`), and `allowWeekendWork` / `allowHolidayWork` are saved on the policy, but no job or check acts on them. Nobody is marked `ABSENT` automatically.
- `ON_LEAVE` isn't set automatically from approved leave.
- [Biometric](biometric.md) punches don't calculate lateness or early leave and ignore break punches. Only web punches through the Time Clock do.
- The notification service has `attendanceApproved` / `attendanceRejected` templates, but nothing calls them, so employees aren't notified when an entry is approved or rejected.

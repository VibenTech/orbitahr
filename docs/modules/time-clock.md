# Time Clock (self-service punching)

**RBAC module:** `time-clock` (create-only) · **Feature flag:** `attendance` · **UI:** the *Clock In / Out* card on the Dashboard (`punch-clock` panel) and at the top of Attendance

## Purpose
Lets an employee clock in, take breaks and clock out for themselves. Each punch writes a `PunchEvent` and updates the day's [Attendance](attendance.md) record, which is where lateness, hours and overtime are calculated.

Time Clock is a separate permission from `attendance:create` on purpose. `attendance:create` means "record attendance for anyone" (HR manual entry). When punching was tied to it, every admin got a punch clock they didn't need.

## Actors
| Actor | Default |
|---|---|
| **Employee**, **People Manager**, **HR Manager** | Hold `time-clock:create` and see the card. |
| **Super Admin / workspace owner** | Does **not** hold it by default, so the card is hidden. An owner who clocks in enables **Time Clock → Create** on their role in Settings → Roles & Permissions. |
| Custom roles | Get it only if granted. The 2026-11-07 migration granted it to every existing role that already had `attendance:create`. |

## How it works
1. **Card visibility.** The card renders only when the user has **both** an explicit `time-clock:create` rule in their permission set **and** a linked employee record. Unlike other modules, the check does *not* use the Super Admin bypass, because that bypass is what put the card in front of owners. Without a grant or an employee profile, the card renders nothing (the dashboard slot collapses).
2. **Today's state.** `GET /api/attendance/today` returns the caller's own record for today (check-in, check-out, break state, break minutes). The card shows a live worked-time counter: check-in to now (or check-out), minus breaks.
3. **Punch actions.** Check in → start/end break (any number of times) → check out. The browser sends its location with check-in/check-out so geofenced policies can be honoured.
4. **What punching always targets.** The API always punches the **caller's own** linked employee record. There's no way to punch for someone else through these endpoints; HR uses manual entry on [Attendance](attendance.md) for that.

All lateness, geofence, source and break rules are listed in [Attendance → Business rules](attendance.md#business-rules).

## Permission model
- Only `create` exists. `view`/`edit`/`delete`/`approve`/`export`/`import` are rejected by the API (`Action "view" is not available on module "time-clock"`) and shown as `—` in the Roles & Permissions matrix. When a manager switches it on, the scope defaults to `own`.
- Defined in `RBAC_MODULE_ACTIONS` (`packages/shared-types/src/rbacSeed.ts`), mirrored by `actions: ["create"]` in `apps/tenant-web/src/lib/orbita/rbac.ts`.

<!-- BEGIN:defaults time-clock -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `time-clock` | — | create (own) | create (own) | create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

## Endpoints
| Method | Path | Required permission |
|---|---|---|
| POST | `/api/attendance/check-in` | `time-clock:create` |
| POST | `/api/attendance/check-out` | `time-clock:create` |
| POST | `/api/attendance/break/start` | `time-clock:create` |
| POST | `/api/attendance/break/end` | `time-clock:create` |
| GET | `/api/attendance/today` | any of `time-clock:create`, `attendance:view` |

## Rollout notes
- Migrations `20261107000000_add_time_clock_rbac_module` and `20261107000001_backfill_time_clock_permissions` add the module and backfill grants. The backfill skips Super Admin and can safely be re-run.
- Signed-in users see the change after their next login or token refresh, because permission rules travel in the auth payload.

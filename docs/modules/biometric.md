# Biometric Devices

**RBAC module:** `biometric` · **Feature flag:** `biometric` · **UI:** Time → Biometric (`/biometric`)

## Purpose
Connects on-site fingerprint, face or RFID terminals (ZKTeco / iClock-compatible) so employees can clock in at the door. Device punches flow into the same daily [Attendance](attendance.md) record as web punches.

## Actors
| Actor | What they do |
|---|---|
| **HR / IT admin** (`biometric:*`) | Registers devices, sets the device's communication key, watches status and punch logs. |
| **The device** | An unattended machine on the customer's network that authenticates with its serial number and comm key, not a user login. |
| **Employees** | Punch on the device. Their record must carry the matching **biometric ID** (the device's "PIN"). |

By default only Super Admin and HR Manager hold `biometric` permissions.

## Key concepts
- **Device** — name, unique **serial number**, model, type (`FINGERPRINT`, `FACE`, `RFID`, `PIN`, `OTHER`), status (`ONLINE`, `OFFLINE`, `MAINTENANCE`), IP address, last seen/sync, enrolled count, optional office.
- **Comm key** — the shared secret the device must present. Stored as a bcrypt hash and **never returned** by the API.
- **Punch event** — raw punch with type, method, device and a dedupe key; `punchState` is `MATCHED` (linked to an employee) or `UNMATCHED` (unknown PIN).
- **Device command** — a queued instruction for the device (`PENDING` → `SENT` → `ACKED` / `FAILED`).

## How a device talks to OrbitaHR (iClock / ADMS "push" protocol)
Mounted at `/api/biometric/iclock`, **outside** normal user authentication. The tenant is resolved from the request as usual, then the `deviceAuth` middleware checks the serial number and comm key. On success the device is marked `ONLINE` and its last-seen time and IP are updated.

| Step | Call | Purpose |
|---|---|---|
| 1 | `GET /cdata?SN=…&options=all` | Device asks for its configuration. |
| 2 | `POST /cdata?SN=…&table=ATTLOG` | Device pushes punches as tab-separated lines: PIN, time, status, verify method… |
| 3 | `GET /getrequest?SN=…` | Device polls for pending commands. |
| 4 | `POST /devicecmd?SN=…` | Device acknowledges a command it ran. |

Responses are plain text; device firmware ignores JSON and retries forever without the acknowledgement it expects.

### Punch ingestion rules
- **Status code → punch type:** 0 check-in, 1 check-out, 2 break start, 3 break end, 4 overtime-in (counted as check-in), 5 overtime-out (counted as check-out).
- The **PIN** is matched to `Employee.biometricId`. An unknown PIN is stored as `UNMATCHED` and skipped. It never fails the batch.
- **Duplicates** (same PIN + time + status from the same device) are ignored, because devices resend their whole buffer.
- **Malformed lines** are skipped individually; one bad row never blocks the good ones.
- Matched punches update the daily attendance record (source `BIOMETRIC`):
  - The **earliest** check-in and the **latest** check-out of the day win, so badging twice doesn't move the times.
  - Hours, half-day and overtime are recomputed with the attendance policy, the same as for web punches.
  - **Unlike web punches**, lateness and early leave aren't calculated (status is `PRESENT`), break punches don't add break minutes, and the policy's allowed-sources and geofence rules don't apply.

## Business rules
| Rule | Message |
|---|---|
| Name and serial number required; serial unique | `Device name is required` / `A device with this serial number already exists` |
| Status must be valid | `Invalid device status` |

- A device's IP address must be a real IPv4 or IPv6 address (`Enter a valid IP address, like 192.168.1.40`).

## Permissions
<!-- BEGIN:defaults biometric -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `biometric` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Device Name, Location, Model, Status, Last Sync, Enrolled Count.

## Endpoints
<!-- BEGIN:endpoints biometric,iclockDevice -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/biometric/logs` | `biometric:view` |
| GET | `/api/biometric` | `biometric:view` |
| GET | `/api/biometric/:id` | `biometric:view` |
| POST | `/api/biometric` | `biometric:create` |
| POST | `/api/biometric/bulk` | `biometric:delete` |
| PATCH | `/api/biometric/:id` | `biometric:edit` |
| PUT | `/api/biometric/:id` | `biometric:edit` |
| DELETE | `/api/biometric/:id` | `biometric:delete` |
| GET | `/api/biometric/iclock/cdata` | Device — serial number + comm key |
| POST | `/api/biometric/iclock/cdata` | Device — serial number + comm key |
| GET | `/api/biometric/iclock/getrequest` | Device — serial number + comm key |
| POST | `/api/biometric/iclock/devicecmd` | Device — serial number + comm key |
<!-- END:endpoints -->

The `iclock` routes are authenticated by the device's serial number and comm key, not a user token.

## Known gaps
- Devices aren't automatically marked `OFFLINE` when they stop polling. The status reflects the last successful contact.
- Fixing unmatched punches (e.g. after setting someone's biometric ID late) is a manual operation.
- Device punches aren't checked for lateness and don't count breaks (see above), so device-based workplaces get no `LATE` statuses.

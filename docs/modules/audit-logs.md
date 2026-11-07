# Audit Logs

**RBAC module:** `audit-logs` · **Feature flag:** `audit-logs` · **UI:** Compliance → Audit Logs (`/audit-logs`)

## Purpose
A read-only trail of who did what: record changes, payslip downloads, permission denials and security events. Used for investigations and audits.

## Actors
| Actor | What they do |
|---|---|
| **HR Manager / Super Admin** (`audit-logs:view`) | Search and filter the log. |
| **The system** | Writes entries. Nobody can edit or delete them through the API. |

## What an entry contains
Timestamp, actor (user ID and name), **action** (e.g. `Create`, `Update`, `Delete`, `Export`, `PermissionDenied`), **resource** and resource ID, IP address, user agent, **severity** (`INFO`, `WARNING`, `CRITICAL`), a human-readable summary, and extra metadata.

### What gets logged
- Create, update and delete actions across modules.
- **Permission denials**: every time `requirePermission` refuses a request, a `WARNING` entry records the missing permission and the method/URL.
- Exports and downloads, such as payslip PDFs.
- Workspace deletion keeps audit entries (their workspace link is cleared).

## Searching
`GET /api/audit-logs` returns entries for the caller's **current workspace only**, and filters by resource, resource ID, action, severity, actor, free text, and a `startDate`/`endDate` range (ISO 8601). Results are paginated (`page` ≥ 1, `limit` 1–100), newest first.

## Permissions
<!-- BEGIN:defaults audit-logs -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `audit-logs` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** IP Address. Other catalog fields: Timestamp, Actor, Action, Resource, Severity, Summary.

## Endpoints
<!-- BEGIN:endpoints audit-logs -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/audit-logs` | `audit-logs:view` |
<!-- END:endpoints -->

## Known gaps
- No export or retention policy; entries are kept indefinitely.

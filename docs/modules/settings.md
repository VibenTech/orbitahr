# Settings & Master Data

**RBAC module:** `settings` (General is gated by `workspace:edit`) · **UI:** System → Settings (`/settings`), Email notifications (`/settings/email`), Trash (`/trash`)

## Purpose
Where admins configure the workspace and keep the shared reference data that other modules depend on: departments, positions, currencies, holidays, leave types and policies, payroll components, email behaviour, the job-board integration, and recovery of deleted records.

## Actors
| Actor | What they do |
|---|---|
| **Super Admin** | Everything, including General (workspace) settings. |
| **HR Manager** (`settings:view/edit`) | Organisation settings, master data, email settings, roles (see [RBAC](rbac.md)), trash. |
| **Everyone signed in** | Reads master-data lists (departments, positions, currencies, countries, cities, holidays, leave types and policies, payroll components) that forms need. |

## Sections

### General (workspace)
`GET/PUT /api/settings/general`: workspace name (≤ 100 characters), description and timezone. Gated by **`workspace:edit`**, because it changes the workspace row. The slug can't be changed (`Workspace slug cannot be changed`).

### Organization
`GET/PUT /api/settings/organization` (`settings:edit`): company name, logo, timezone, locale, date format, first day of week, legal name, EIN/tax ID, industry, company size, fiscal year start, holiday calendar, **working days** and **standard hours** (used by [Leave](leave.md) day counting and [Attendance](attendance.md)), and **probation months** (0–36). The tenant slug can't be changed.

### Attendance rules
Clock-in rules (grace periods, half-day and overtime thresholds, geofence, allowed sources…) are covered in [Attendance](attendance.md#attendance-policy-settings). Validation includes grace 0–120 minutes, working hours 1–24, overtime multiplier 1–3, break 0–480 minutes and auto-absent 0–24 hours.

### Master data
| Data | Scope | Endpoint | Delete rule |
|---|---|---|---|
| **Departments** | Workspace | `/api/departments` | Not while it has active employees (`Cannot delete a department with active employees — reassign them first`). Names unique. |
| **Positions** (job titles) | Organisation | `/api/positions` | Not while assigned (`Cannot delete a position with assigned employees — reassign them first`). Can carry permissions. |
| **Currencies** | Organisation | `/api/currencies` | Codes unique. The **base currency** can't be deleted (`…set another currency as base first`). Bulk enable/disable. |
| **Public holidays** | Workspace | `/api/public-holidays` | Single-day entries with type `PUBLIC`, `COMPANY` or `REGIONAL`. Used to skip days in leave counts and flag attendance. `GET /upcoming` lists the next ones. |
| **Leave types / policies** | Organisation / workspace | `/api/leave-types`, `/api/leave-policies` | See [Leave](leave.md). |
| **Payroll components** | Organisation | `/api/payroll-components` | See [Payroll](payroll.md). |
| **Expense categories** | Organisation | `/api/expenses/categories` | See [Expenses](expense.md). |
| **Countries, cities** | Reference | `/api/countries`, `/api/cities` | Read-only lists. |

All writes require `settings:edit`.

### Email notifications
`GET/PUT /api/settings/email-notifications`: turn each automatic email on or off for the workspace. All are on by default.

| Group | Emails |
|---|---|
| Projects | Added to a project · Task assigned or reassigned |
| Assets | Asset assigned · Asset returned or unassigned |
| Approvals | Leave approved or rejected · Expense approved or rejected |
| People operations | Onboarding checklist started · Document and visa expiry digest |

### Email delivery
`GET/PUT /api/settings/email-delivery`: send through the platform's email service (default) or the company's **own SMTP server** (host, port, secure connection, username, password, sender and reply-to address). The password is stored **encrypted**. The SMTP host must resolve only to public IP addresses, which stops it being pointed at internal systems. `POST /email-delivery/test` sends a test message.

### Job board (Career API)
`GET /api/settings/job-board`; `PUT /job-board/cors-origins` (allowed website origins for the public [Career API](job.md#public-career-api)); `POST /job-board/rotate-apply-secret` (issues a new apply secret, shown once).

### Trash
`GET /api/trash` (`settings:view`) lists soft-deleted records. `POST /api/trash/:entity/:id/restore` brings one back (`settings:edit`) and `DELETE /api/trash/:entity/:id` removes it permanently (`settings:delete`, which HR Managers don't hold by default, so they can restore but not destroy). It covers **employees, documents, expenses, assets, projects, disciplinary cases, disciplinary policies, perks, announcements, benefit plans, jobs, compliance policies, compliance documents, trainings, certifications, audit findings, compliance reports, succession plans and workforce scenarios**. Other soft-deleted records aren't listed here.

### Tenant settings & features
`GET /api/tenant/settings`, `PUT /api/tenant/settings` (`settings:edit`) and `GET /api/tenant/features` (the plan's enabled modules).

### Roles
Each person holds **one role**: assigning a role replaces the one they had, and choosing **No role** leaves them with only what their position grants. A change applies on the person's next request, with no need to sign in again. The workspace's **last Super Admin** can't be removed or given another role (`409`). A deleted custom role's name can be used again. Nobody can grant a permission they don't hold themselves.

### Not available yet
These sections say so on screen instead of offering controls that do nothing: **Authentication** (SSO, MFA, IP rules), **Data & Privacy** (region, retention, payroll export), **Integrations**, **Notifications** (workspace defaults; in-app notifications are always on and emails are set under Email notifications), **Billing** (handled by the OrbitaHR team), and in **Danger Zone** the full data export and ownership transfer. Deleting a workspace is done from **Workspaces**. **Appearance** has a working light/dark/system theme (the same as the top-bar switch); accent colour and density are planned.

## Permissions
<!-- BEGIN:defaults settings -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `settings` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Setting Value. Other catalog fields: Section, Setting Key.

## Endpoints
<!-- BEGIN:endpoints settings,departments,positions,currencies,holidays,countries,cities,trash,uploads -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/settings/general` | `settings:view` |
| PUT | `/api/settings/general` | `workspace:edit` |
| GET | `/api/settings/organization` | `settings:view` |
| PUT | `/api/settings/organization` | `settings:edit` |
| GET | `/api/settings/email-notifications` | `settings:view` |
| PUT | `/api/settings/email-notifications` | `settings:edit` |
| GET | `/api/settings/email-delivery` | `settings:view` |
| PUT | `/api/settings/email-delivery` | `settings:edit` |
| POST | `/api/settings/email-delivery/test` | `settings:edit` |
| GET | `/api/settings/job-board` | `settings:view` |
| PUT | `/api/settings/job-board/cors-origins` | `settings:edit` |
| POST | `/api/settings/job-board/rotate-apply-secret` | `settings:edit` |
| GET | `/api/departments` | Any signed-in user |
| GET | `/api/departments/:id` | Any signed-in user |
| POST | `/api/departments` | `settings:edit` |
| POST | `/api/departments/bulk` | `settings:edit` |
| PATCH | `/api/departments/:id` | `settings:edit` |
| PUT | `/api/departments/:id` | `settings:edit` |
| DELETE | `/api/departments/:id` | `settings:edit` |
| GET | `/api/positions` | Any signed-in user |
| GET | `/api/positions/:id` | Any signed-in user |
| GET | `/api/positions/:id/permissions` | `settings:view` |
| POST | `/api/positions` | `settings:edit` |
| POST | `/api/positions/bulk` | `settings:edit` |
| PATCH | `/api/positions/:id` | `settings:edit` |
| PUT | `/api/positions/:id` | `settings:edit` |
| PUT | `/api/positions/:id/permissions` | `settings:edit` |
| DELETE | `/api/positions/:id` | `settings:edit` |
| GET | `/api/currencies` | Any signed-in user |
| GET | `/api/currencies/:id` | Any signed-in user |
| POST | `/api/currencies` | `settings:edit` |
| POST | `/api/currencies/bulk` | `settings:edit` |
| PATCH | `/api/currencies/:id` | `settings:edit` |
| PUT | `/api/currencies/:id` | `settings:edit` |
| DELETE | `/api/currencies/:id` | `settings:edit` |
| GET | `/api/public-holidays/upcoming` | Any signed-in user |
| GET | `/api/public-holidays` | Any signed-in user |
| GET | `/api/public-holidays/:id` | Any signed-in user |
| POST | `/api/public-holidays` | `settings:edit` |
| POST | `/api/public-holidays/bulk` | `settings:edit` |
| PATCH | `/api/public-holidays/:id` | `settings:edit` |
| PUT | `/api/public-holidays/:id` | `settings:edit` |
| DELETE | `/api/public-holidays/:id` | `settings:edit` |
| GET | `/api/countries` | Any signed-in user |
| GET | `/api/cities` | Any signed-in user |
| GET | `/api/trash` | `settings:view` |
| POST | `/api/trash/:entity/:id/restore` | `settings:edit` |
| DELETE | `/api/trash/:entity/:id` | `settings:delete` |
| POST | `/api/uploads` | Any signed-in user |
| GET | `/api/uploads/presign` | Any signed-in user |
| GET | `/api/uploads/tenants/:slug/:category/:filename` | Any signed-in user |
<!-- END:endpoints -->

`POST /api/uploads` is the shared file-upload endpoint used by documents, receipts, resumes and avatars: per-category allowed types, a 10 MB limit, and content checks.

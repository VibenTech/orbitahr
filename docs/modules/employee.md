# Employees (with Team, Org Chart and 1:1 meetings)

**RBAC modules:** `employee`, `team`, `org-chart` · **Feature flag:** none (core) · **UI:** People → Employees (`/employees`), Team (`/team`), Org Chart (`/org-chart`)

## Purpose
The employee record is the centre of the HRMS. Every other module (leave, attendance, payroll, performance, assets…) hangs off it. This module covers the directory, the employee profile, creating a sign-in for each employee, bulk import, and the reporting line that drives manager scope everywhere else. Team and Org Chart are read-only views over the same data, and 1:1 meetings are scheduled between managers and their reports.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Views their own record (`employee:view` at `own`) and the org chart (`org-chart:view` at `all`). |
| **People Manager** | Views their team's records and schedules 1:1s with direct reports. |
| **HR Manager** | Creates, imports, edits and duplicates employees; sets passwords; assigns roles if they hold `settings:edit`. Can't delete (no `delete` grant). |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Employee** — workspace-scoped person record. Identity (name, email, phone, DOB, address, emergency contact), employment (department, job title, position, manager, employment type, location, start / probation-end / contract-end dates), salary, bank details, social links, biometric ID.
- **Employment type:** `FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERN`.
- **Employee status:** `ONBOARDING` → `ACTIVE` → `ON_LEAVE` / `NOTICE` → `OFFBOARDING` → `TERMINATED`. [Onboarding](onboarding.md) and [Offboarding](offboarding.md) drive these automatically.
- **User (login)** — a tenant-wide sign-in account (`ACTIVE`, `INVITED`, `SUSPENDED`). One user can be an employee in several workspaces through **workspace memberships**.
- **Manager** — `managerId` on the employee. It defines **team** scope (direct reports, plus everyone in departments the user heads) across every module.
- **Position** (job title catalog) and **Department** — master data managed in [Settings](settings.md). A position can carry its own permissions ([RBAC](rbac.md)).

## Workflows

### Create an employee
1. HR fills in the wizard (or calls `POST /api/employees`). Required: first and last name, email, phone, department, job title, location.
2. **A login is created or linked by default.** If a user with that email already exists in the tenant, it's reused (email is unique per tenant) and a workspace membership is added. Otherwise a new user is created:
   - with an initial password → `ACTIVE`;
   - without one → `INVITED`, until an admin sets one with `POST /api/employees/:id/set-password` (body: `{ newPassword }`, at least 8 characters). Setting it activates an `INVITED` account; a `SUSPENDED` account stays suspended.
   - Pass `createLogin: false` to create a record with no login (e.g. someone who never signs in).
3. **Role at creation.** A role can be picked in the wizard (`roleId`). This needs the actor to hold `settings:edit`, because assigning a role is a permissions action, not an employee edit.
4. **Salary.** The annual salary on the record is synced into the employee's open [compensation](payroll.md) record (annual ÷ pay periods, default monthly). It's optional: an employee with no salary (e.g. an owner paid outside the system) is skipped by payroll.

### Edit
- **Optimistic locking.** The UI sends the `updatedAt` it loaded. If someone else saved in between, the edit is refused (`This employee was changed by someone else — reload and try again`), so nobody silently overwrites a colleague's change.
- **Field rules.** Fields the actor's role hides can't be written (`Not permitted to edit: salary, bankDetails`).
- **Scope.** A `team`/`department`-scope editor can only modify employees inside their scope. Creating a brand-new record needs a wider scope (`Creating records requires all scope or higher`).

### Import, duplicate, bulk
- `POST /api/employees/import` — CSV import of up to **2,000 rows** per call.
- `POST /api/employees/:id/duplicate` — copies a record with a placeholder email, which must be changed before that person can sign in.
- `POST /api/employees/bulk` — archive / restore / delete many at once.

### Team and Org Chart
- **Team** (`GET /api/team/members`, `team:view`) — roster for Settings → Team & Roles: each member with their position and assigned RBAC role.
- **Org Chart** reads the employee list with `org-chart:view`. Every default role can see the full chart (name, title, department, manager, work email, direct reports only, no sensitive fields). The API enforces this: colleagues outside the viewer's `employee:view` scope come back with those directory fields only — no salary, phone, bank, address, birthday, contract or emergency details. People who have left are listed only for viewers who may see their record.

### 1:1 meetings
A manager (organizer) schedules a 1:1 with one attendee: date, `HH:mm` time, duration 1–1440 minutes, agenda and notes (≤ 5,000 characters each), and an optional meeting link (http/https only). Status: `SCHEDULED` → `COMPLETED` / `CANCELLED`.
- Only the two parties see a meeting, unless the viewer has a broader scope.
- Without a broad employee scope, a user can only schedule with their **direct reports or their own manager**. A department-scoped user can schedule within their department.
- Either party (organizer or attendee), or a broader-scoped admin, can modify or cancel it.

## Business rules
| Rule | Message |
|---|---|
| Email unique among employees; valid format | `An employee with this email already exists` / `Email is not a valid address` |
| Email not used by another login | `Another login account already uses this email` |
| Phone 7–20 characters, digits and `+ ( ) - .` | `Phone must be 7–20 characters using digits, spaces, and + ( ) - .` |
| Date of birth not in the future; start date after DOB | `Date of birth cannot be in the future` / `Start date must be after date of birth` |
| Probation end and contract end on or after start date | `Probation end date must be on or after start date` |
| Salary is a non-negative number | `Salary cannot be negative` |
| An employee can't be their own manager; manager must exist | `An employee cannot be their own manager` |
| Department must exist | `Department not found` |
| Set-password needs a linked login | `This employee has no login account to set a password for` |
| Import limit | `Too many rows — import at most 2000 at a time` |
| 1:1 — not with yourself; needs an employee profile; within allowed relationship | `You cannot schedule a 1:1 with yourself` / `You may only schedule 1:1 meetings with your direct reports or manager` |

## The admin login isn't staff
Every workspace is created with an admin login (Super Admin), and that login gets a stand-in employee record, "Workspace Owner" in the department "Workspace Owners", so employee-scoped features work for it. It is not a person on staff, so it is left out of Employees, the org chart, people pickers, department lists, and the headcounts on the dashboard, Analytics and Workforce. It still signs in with full access, and still appears in Settings → Team, which lists logins.

It becomes a normal employee once it describes a real one: it gets another job title, a salary, or someone reports to it. An owner who also works at the company does this from **My Profile → Add my details**; they don't need a second record. The rule lives in `services/tenant-api/src/utils/placeholderOwner.ts`.

## Permissions
<!-- BEGIN:defaults employee,team,org-chart -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `employee` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |
| `team` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | — |
| `org-chart` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view (all) | view (all) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields (employee):** Salary, Bank Details, Phone, Home Address, Emergency Contact. Other catalog fields: Name, Email, Department, Role, Status, Work Location, Manager, Start Date, Birthday.

## Endpoints
<!-- BEGIN:endpoints employees,team,one-on-ones -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/employees` | any of `employee:view`, `team:view`, `org-chart:view` |
| GET | `/api/employees/:id` | any of `employee:view`, `team:view`, `org-chart:view` |
| POST | `/api/employees` | `employee:create` |
| POST | `/api/employees/import` | `employee:create` |
| POST | `/api/employees/bulk` | any of `employee:edit`, `employee:delete` |
| POST | `/api/employees/:id/duplicate` | `employee:create` |
| POST | `/api/employees/:id/set-password` | `employee:edit` |
| PATCH | `/api/employees/:id` | `employee:edit` |
| PUT | `/api/employees/:id` | `employee:edit` |
| DELETE | `/api/employees/:id` | `employee:delete` |
| GET | `/api/team/members` | `team:view` |
| GET | `/api/one-on-ones` | any of `employee:view`, `team:view` |
| GET | `/api/one-on-ones/:id` | any of `employee:view`, `team:view` |
| POST | `/api/one-on-ones` | any of `employee:view`, `team:view` |
| POST | `/api/one-on-ones/bulk` | any of `employee:view`, `team:view` |
| PATCH | `/api/one-on-ones/:id` | any of `employee:view`, `team:view` |
| PUT | `/api/one-on-ones/:id` | any of `employee:view`, `team:view` |
| DELETE | `/api/one-on-ones/:id` | any of `employee:view`, `team:view` |
<!-- END:endpoints -->

The employee list and detail accept any of `employee:view`, `team:view` or `org-chart:view`; row scope and field rules then decide what's returned. 1:1 routes accept `employee:view` or `team:view`, and the service applies the relationship rules above.

## Known gaps
- 1:1 routes are gated on *view* permissions for create/edit/delete as well, so whether you can schedule is decided by the relationship rules in the service, not by a dedicated action.

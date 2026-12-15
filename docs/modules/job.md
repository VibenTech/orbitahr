# Jobs & Recruitment (with the public Career API)

**RBAC module:** `job` (job-board settings gated by `settings:*`) · **Feature flag:** `recruitment` · **UI:** Hiring → Jobs (`/jobs`), plus Jobs → *Career API*

## Purpose
Publishes open positions, collects candidates (from the HR team or from the company's own careers site through the public Career API) and moves them through a hiring pipeline board. [Interviews](interviews.md) are scheduled against jobs and applications.

## Actors
| Actor | What they do |
|---|---|
| **Recruiter / HR Manager** | Creates jobs and job templates, adds and moves candidates, manages the Career API. |
| **Hiring manager** | Named on the job (`hiringManagerId`). Needs `job:view`/`job:edit` to work the pipeline. |
| **External candidate** | Applies through the company's careers page, which calls the public API with no login. |
| **Careers site / ATS integration** | Server-to-server caller holding the workspace's **apply secret**. |
| **Super Admin** | Everything, including deleting jobs and candidates. |

Employees and People Managers have no `job` access by default.

## Key concepts
- **Job** — title, department, location, employment type, **level** (`ENTRY`, `MID`, `SENIOR`, `LEAD`, `MANAGER`), openings, salary min/max, skills, remote flag, deadline, hiring manager, posted date, applicant count. **Status:** `OPEN`, `ON_HOLD`, `FILLED`, `CLOSED`.
- **Job application (candidate)** — candidate name, email, phone, source, resume, cover letter, score, rating, notes, rejection reason. **Stage:** `APPLIED` → `SCREENING` → `INTERVIEW` → `OFFER` → `HIRED` or `REJECTED`. Moving to `HIRED` stamps `hiredAt`.
- **Job template** — a reusable posting with a unique title. **Apply** (`POST /api/job-templates/:id/apply`) creates a real job from it.

## Hiring pipeline
The Jobs page shows a Kanban board with one column per stage. Dragging a card calls `PATCH /api/job-applications/:id` with the new stage. Candidates can also be added by hand (`POST /api/job-applications`, requires `job:edit`).

## Public Career API
Lets a tenant show its openings on its own website and receive applications directly.

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/public/jobs/v1` | none | API info |
| `GET /api/public/jobs/v1/listings` | none | Published jobs |
| `GET /api/public/jobs/v1/listings/:id` | none | One published job |
| `POST /api/public/jobs/v1/applications` | **apply secret** | Submit an application, with an optional resume upload |

Rules:
- A job is **published** when its status is `OPEN` and its deadline is empty or still in the future. Anything else returns `Job not found or not accepting public listings/applications`.
- The listing shows title, description, department, location, type, remote flag, salary range (when set), posted date and requirements (from skills).
- **Apply secret.** Applications must send the workspace's secret as `Authorization: Bearer <secret>` or an `X-Job-Board-Apply-Secret` header. It's stored hashed and rotated from Settings (`POST /api/settings/job-board/rotate-apply-secret`). A missing or wrong secret returns `401 Invalid or missing integration secret.`
- **One application per email per job** (`409 You have already applied for this position`).
- **Resume** must be a PDF or Word file, checked by the file's real content and not just its extension, and within the upload size limit.
- **CORS.** Browser calls from other origins are allowed only for origins listed per workspace (`job_board_settings.allowed_cors_origins`, managed in Jobs → Career API; up to a fixed maximum). There's no deploy-time environment variable for this.
- The whole API requires the tenant's plan to include the `recruitment` feature.
- **Public base URL** shown in the HR UI comes from `GET /api/tenant-context` (`jobApiPublicBaseUrl`) and can be overridden with `TENANT_JOB_API_PUBLIC_BASE` on tenant-web.

## Business rules
- Only the title is required when creating a job; a status-only update (hold, archive) works on its own. Salaries can't be negative and minimum can't exceed maximum; openings at least 1. An applicant's email can't apply twice to the same job (`409`); an unknown stage is `400`.
| Rule | Message |
|---|---|
| Job title required | `Job title is required` |
| Candidate name and job required | `Candidate name is required` / `Job is required` |
| Template title required and unique | `A template with this title already exists` |
| Valid candidate email on public apply | `Valid email required` |
| Duplicate public application | `You have already applied for this position` |
| Resume type | `Resume file must be PDF or Word (.doc, .docx)` |

- **Candidate edits** — a candidate can be moved to another job (the duplicate-email check runs again) and their cover letter edited. Fit score is 0–100; anything else is refused, not trimmed. A resume is an uploaded PDF or Word file, or an `http(s)` link. Moving someone back from `HIRED` or `REJECTED` clears that date.
- Candidates are sorted by the score recruiters enter; nothing scores them automatically.
- Job templates follow the same salary rules as jobs.

## Permissions
<!-- BEGIN:defaults job -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `job` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Salary Range. Other catalog fields: Title, Department, Location, Openings, Applicants, Status.

## Endpoints
<!-- BEGIN:endpoints jobs,jobApplications,jobTemplates,publicJobs -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/jobs` | `job:view` |
| GET | `/api/jobs/:id` | `job:view` |
| POST | `/api/jobs` | `job:create` |
| POST | `/api/jobs/bulk` | `job:delete` |
| PATCH | `/api/jobs/:id` | `job:edit` |
| PUT | `/api/jobs/:id` | `job:edit` |
| DELETE | `/api/jobs/:id` | `job:delete` |
| GET | `/api/job-applications` | `job:view` |
| GET | `/api/job-applications/:id` | `job:view` |
| POST | `/api/job-applications` | `job:edit` |
| POST | `/api/job-applications/bulk` | `job:delete` |
| PATCH | `/api/job-applications/:id` | `job:edit` |
| PUT | `/api/job-applications/:id` | `job:edit` |
| DELETE | `/api/job-applications/:id` | `job:delete` |
| GET | `/api/job-templates` | `job:view` |
| GET | `/api/job-templates/:id` | `job:view` |
| POST | `/api/job-templates` | `job:create` |
| POST | `/api/job-templates/bulk` | `job:delete` |
| POST | `/api/job-templates/:id/apply` | `job:create` |
| PATCH | `/api/job-templates/:id` | `job:edit` |
| PUT | `/api/job-templates/:id` | `job:edit` |
| DELETE | `/api/job-templates/:id` | `job:delete` |
| GET | `/api/public/jobs/v1` | Public |
| GET | `/api/public/jobs/v1/listings` | Public |
| GET | `/api/public/jobs/v1/listings/:id` | Public |
| POST | `/api/public/jobs/v1/applications` | Public — job-board apply secret |
<!-- END:endpoints -->

Job-board settings live under [Settings](settings.md) (`/api/settings/job-board…`).

## Known gaps
- The Career API serves the tenant's **default workspace** only; jobs in other workspaces can't be published to a careers site.
- Moving a candidate to `HIRED` doesn't create an employee record or start [Onboarding](onboarding.md); HR does that separately.
- Candidates aren't emailed automatically when their stage changes.

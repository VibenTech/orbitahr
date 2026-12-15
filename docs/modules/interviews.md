# Interviews

**RBAC module:** `interviews` · **Feature flag:** `interviews` · **UI:** Hiring → Interviews (`/my-interviews`)

## Purpose
Schedules interviews for candidates, records each interviewer's rating, feedback and hire recommendation, and keeps reusable interview **panels** and **templates**.

## Actors
| Actor | What they do |
|---|---|
| **Recruiter / HR Manager** | Schedules interviews, manages panels and templates, sees all feedback. |
| **Interviewer** | Sees interviews assigned to them and records feedback, if their role holds `interviews:view/edit`. |
| **Super Admin** | Everything, including delete. |

Employees and People Managers have no `interviews` access by default. Grant it to anyone who interviews.

## Key concepts
- **Interview** — candidate name and email, role, optional link to a [job and application](job.md), **type** (`SCREENING`, `TECHNICAL`, `SYSTEM_DESIGN`, `CULTURAL`, `PANEL`), scheduled date and time, duration, location or meeting URL, lead interviewer and panelists, **status** (`SCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), and the outcome: rating, notes, feedback and **recommendation** (`STRONG_HIRE`, `HIRE`, `NO_HIRE`, `STRONG_NO_HIRE`).
- **Panel** — a named group of interviewers for a stage, with a rubric. Tracks how many interviews it has been scheduled for.
- **Template** — an interview format: type, number of stages, scoring criteria, usage count and last-used date.

## Workflow
1. **Schedule** — `POST /api/interviews` with candidate name, role and scheduled date/time (all required). Linking a job/application ties it into the pipeline.
2. **Conduct** — after the interview, update the status to `COMPLETED` (or `NO_SHOW` / `CANCELLED`) and record rating, feedback and recommendation.
3. **Decide** — the recruiter moves the candidate's [application stage](job.md#hiring-pipeline) based on the recommendations.

## Business rules
- Rows carry `date` and `time` on the workspace clock; rescheduling by date/time moves the interview. Ratings are 1–5 and meeting links must be `http(s)`. No sample interview panels are created.
| Rule | Message |
|---|---|
| Candidate name, role and scheduled date/time required | `Candidate name is required` / `Role is required` / `Scheduled date/time is required` |
| Panel and template names required | `Panel name is required` / `Template name is required` |

- A template needs at least one stage (`Stages count must be 1 or more`).
- The evaluation form saves the rating, recommendation and feedback, and marks the interview `COMPLETED`.

## Permissions
<!-- BEGIN:defaults interviews -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `interviews` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Rating. Other catalog fields: Candidate, Role, Interview Type, Date, Interviewers, Status.

## Endpoints
<!-- BEGIN:endpoints interviews -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/interviews/panels` | `interviews:view` |
| GET | `/api/interviews/panels/:id` | `interviews:view` |
| POST | `/api/interviews/panels` | `interviews:create` |
| PATCH | `/api/interviews/panels/:id` | `interviews:edit` |
| PUT | `/api/interviews/panels/:id` | `interviews:edit` |
| DELETE | `/api/interviews/panels/:id` | `interviews:delete` |
| GET | `/api/interviews/templates` | `interviews:view` |
| GET | `/api/interviews/templates/:id` | `interviews:view` |
| POST | `/api/interviews/templates` | `interviews:create` |
| PATCH | `/api/interviews/templates/:id` | `interviews:edit` |
| PUT | `/api/interviews/templates/:id` | `interviews:edit` |
| DELETE | `/api/interviews/templates/:id` | `interviews:delete` |
| GET | `/api/interviews` | `interviews:view` |
| GET | `/api/interviews/:id` | `interviews:view` |
| POST | `/api/interviews` | `interviews:create` |
| POST | `/api/interviews/bulk` | `interviews:delete` |
| PATCH | `/api/interviews/:id` | `interviews:edit` |
| PUT | `/api/interviews/:id` | `interviews:edit` |
| DELETE | `/api/interviews/:id` | `interviews:delete` |
<!-- END:endpoints -->

## Known gaps
- Interviewers aren't notified when they're assigned, and recruiters aren't notified when feedback is submitted. The notification templates (`interviewAssigned`, `interviewFeedbackSubmitted`, `interviewStatusChanged`) exist but nothing calls them.
- No calendar invites are sent.
- Recording feedback doesn't change the candidate's application stage automatically.

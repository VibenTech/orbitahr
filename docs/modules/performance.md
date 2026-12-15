# Performance

**RBAC module:** `performance` · **Feature flag:** `performance` · **UI:** Talent → Performance Reviews (`/performance-reviews`)

## Purpose
Runs the performance cycle: review periods, review forms, reviews themselves (self, manager, peer, 360°), goals tracked as OKRs, and a 9-box **calibration** grid that also feeds [Succession](succession.md).

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Sees their own reviews and objectives (`performance:view` at `own`). |
| **People Manager** | Sees their team's reviews and objectives; signs off reviews others submitted within the team. |
| **HR Manager** | Runs cycles, templates and reviews for everyone, calibrates, exports. |
| **Super Admin** | Everything, including delete. |

## Building blocks
| Object | Description |
|---|---|
| **Cycle** | A review period: name, type (`QUARTERLY`, `ANNUAL`, `MID_YEAR`, `CUSTOM`), start/end dates, status `DRAFT` → `ACTIVE` → `CLOSED`. Reviews, objectives and calibration entries hang off a cycle. |
| **Template** | A review form: name, review type, question set (JSON), and a default flag. |
| **Review** | One row per (employee, cycle, reviewer, type). Type `SELF`, `MANAGER`, `PEER`, `THREE_SIXTY`; status `NOT_STARTED` → `IN_PROGRESS` → `SUBMITTED` → `COMPLETED`; score, due date, submitted-at, comments. |
| **Objective (OKR)** | Owner, optional cycle, title, confidence (`LOW`/`MEDIUM`/`HIGH`), status (`ON_TRACK`, `AT_RISK`, `OFF_TRACK`, `COMPLETED`) and **key results** (target, current, unit). |
| **Calibration entry** | Per (cycle, employee): performance rating and potential rating (`LOW`, `CORE`, `HIGH`), which place the employee on the 9-box grid, plus notes. |

## Who sees what
Every read is row-scoped by `performance:view`: an employee sees their own reviews, objectives and 9-box rating; a manager sees their team's; HR sees everyone. A reviewer also sees the reviews they are writing. (Before this was enforced, any `performance:view` holder — including every employee — could list the whole workspace's reviews and scores.)

## Workflows
1. **Set up a cycle** with dates; end must be after start.
2. **Create reviews** for employees in the cycle, optionally from a template. Duplicates are refused: one review per employee + cycle + type + reviewer.
3. **Complete reviews** — reviewers fill in score and comments and move the status forward.
4. **Track OKRs** — objective progress is **derived** from key results (each key result's current ÷ target, averaged across key results). It isn't typed in.
5. **Calibrate** — `PATCH /api/performance-calibration/:employeeId` stores performance and potential ratings for the cycle. The grid view shows each employee's **average review score** for the cycle alongside, for context. Nobody sees their own entry unless they hold `performance:view` at `all`: at `own` scope the grid is empty and the tab is hidden, and a manager sees their reports but not themself.
6. **Report** — `GET /performance-reviews/stats` for dashboards, `GET /performance-reviews/export` (`performance:export`) for CSV.

Cycles, templates, objectives and reviews can all be duplicated (`POST …/:id/duplicate`).

## Business rules
- The assigned **reviewer** can fill in a review (score, comments, status short of `COMPLETED`) without `performance:edit`; HR completes it.
- **Sign off** — `performance:approve` closes a `SUBMITTED` review for someone within its scope, and changes nothing else. Nobody signs off a review they wrote or one about themselves (`You can't sign off this review`).
- A `SELF` review's reviewer is the subject; a `MANAGER` review defaults to the subject's manager. Nobody writes a non-self review about themselves. Score 0–5. The reviewer is notified. Stats and CSV export only count reviews the caller can see.
| Rule | Message |
|---|---|
| Cycle name and dates required; end after start | `End date must be after start date` |
| A cycle with active reviews can't be deleted | `Cannot delete a cycle with active reviews — remove or reassign them first` |
| Review needs employee, cycle, type and due date | `Due date is required` |
| One review per employee/cycle/type/reviewer | `A review already exists for this employee, cycle, type and reviewer` |
| Objective needs a title and an existing owner | `Objective title is required` / `Owner not found` |

- A key result's target must be above zero.
- **1:1s** can be moved or cancelled. Times are on the workspace clock, and the other person is told about the change.

## Permissions
<!-- BEGIN:defaults performance -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `performance` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Score, Feedback, Rating. Other catalog fields: Review Cycle, OKRs, Reviewer.

## Endpoints
<!-- BEGIN:endpoints performance-cycles,performance-templates,performance-reviews,performance-objectives,performance-calibration -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/performance-cycles` | `performance:view` |
| GET | `/api/performance-cycles/:id` | `performance:view` |
| POST | `/api/performance-cycles` | `performance:create` |
| POST | `/api/performance-cycles/bulk` | `performance:delete` |
| POST | `/api/performance-cycles/:id/duplicate` | `performance:create` |
| PATCH | `/api/performance-cycles/:id` | `performance:edit` |
| PUT | `/api/performance-cycles/:id` | `performance:edit` |
| DELETE | `/api/performance-cycles/:id` | `performance:delete` |
| GET | `/api/performance-templates` | `performance:view` |
| GET | `/api/performance-templates/:id` | `performance:view` |
| POST | `/api/performance-templates` | `performance:create` |
| POST | `/api/performance-templates/bulk` | `performance:delete` |
| POST | `/api/performance-templates/:id/duplicate` | `performance:create` |
| PATCH | `/api/performance-templates/:id` | `performance:edit` |
| PUT | `/api/performance-templates/:id` | `performance:edit` |
| DELETE | `/api/performance-templates/:id` | `performance:delete` |
| GET | `/api/performance-reviews` | `performance:view` |
| GET | `/api/performance-reviews/stats` | `performance:view` |
| GET | `/api/performance-reviews/export` | `performance:export` |
| GET | `/api/performance-reviews/:id` | `performance:view` |
| POST | `/api/performance-reviews` | `performance:create` |
| POST | `/api/performance-reviews/bulk` | `performance:delete` |
| POST | `/api/performance-reviews/:id/duplicate` | `performance:create` |
| PATCH | `/api/performance-reviews/:id` | any of `performance:edit`, `performance:view` |
| PUT | `/api/performance-reviews/:id` | any of `performance:edit`, `performance:view` |
| DELETE | `/api/performance-reviews/:id` | `performance:delete` |
| GET | `/api/performance-objectives` | `performance:view` |
| GET | `/api/performance-objectives/:id` | `performance:view` |
| POST | `/api/performance-objectives` | `performance:create` |
| POST | `/api/performance-objectives/bulk` | `performance:delete` |
| POST | `/api/performance-objectives/:id/duplicate` | `performance:create` |
| POST | `/api/performance-objectives/:id/progress` | `performance:view` |
| PATCH | `/api/performance-objectives/:id` | `performance:edit` |
| PUT | `/api/performance-objectives/:id` | `performance:edit` |
| DELETE | `/api/performance-objectives/:id` | `performance:delete` |
| GET | `/api/performance-calibration` | `performance:view` |
| PATCH | `/api/performance-calibration/:employeeId` | `performance:edit` |
<!-- END:endpoints -->

## Known gaps
- Reviewers aren't notified when a review is assigned (a `performanceReviewAssigned` template exists, but nothing calls it).
- Cycle status doesn't lock reviews: reviews in a `CLOSED` cycle can still be edited.
- Employees can't write their own self-review by default, because the Employee role only has `performance:view`.

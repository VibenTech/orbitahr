# Team Pulse

**RBAC module:** `team-pulse` · **Feature flag:** `team-pulse` · **UI:** Talent → Team Pulse (`/pulse`)

## Purpose
Short, frequent engagement surveys. Employees rate how things are going (1–10) and can leave a comment; HR sees the engagement score, trends, themes and comments by department.

## Actors
| Actor | What they do |
|---|---|
| **Any signed-in employee** | Submits **one** response per survey. The submit endpoint needs no module permission, only a linked employee record. |
| **HR Manager** (`team-pulse:*`) | Creates surveys, reads results and individual responses. |
| **Super Admin** | Everything. |

Employees and People Managers can't *view* survey results by default.

## Key concepts
- **Survey** — name, audience, deadline, `isAnonymous` (defaults to **true**), status `DRAFT` → `ACTIVE` → `CLOSED`.
- **Response** — score **1–10** (enforced by a database check), sentiment, comments, and the responding employee.

## How results are computed (`GET /api/pulse-surveys/summary`)
1. **Engagement score** — the average response score scaled to 0–100.
2. **Trend** — the last 30 days compared with the previous 30.
3. **Category breakdown** and a 6-month **sentiment timeline**.
4. **Comments feed** — the latest 10 comments, tone-classed by score (≥ 9 positive, ≥ 7 neutral, otherwise negative). Authors show as **"Anonymous"** for anonymous surveys.
5. **Top themes** — a simple word-frequency cloud from comments.
6. **By department** trends.

## Business rules
- Opening a survey sends its audience a **New survey for you** notice linking to the dashboard (`/?survey=<id>`). Answering marks that person's notice read.
| Rule | Message |
|---|---|
| One response per employee per survey | `You have already submitted a response for this survey` |
| Survey must be in the caller's workspace, `ACTIVE` and before its deadline | `Survey not found` / `This survey is not accepting responses` / `This survey has closed` |
| Respondent must have an employee record | `Employee record not found for user` |
| Score 1–10 | Database constraint `pulse_score_range` |

- The response deadline can't be in the past, when creating a survey or moving its deadline (`The response deadline cannot be in the past`).

## Permissions
<!-- BEGIN:defaults team-pulse -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `team-pulse` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Engagement Score, Comments. Other catalog fields: Category, Sentiment, Department.

## Endpoints
<!-- BEGIN:endpoints pulseSurveys,pulseSurveyResponses -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/pulse-surveys/summary` | `team-pulse:view` |
| GET | `/api/pulse-surveys/mine` | Any signed-in user |
| GET | `/api/pulse-surveys` | `team-pulse:view` |
| GET | `/api/pulse-surveys/:id` | `team-pulse:view` |
| POST | `/api/pulse-surveys` | `team-pulse:create` |
| POST | `/api/pulse-surveys/bulk` | `team-pulse:delete` |
| POST | `/api/pulse-surveys/:id/duplicate` | `team-pulse:create` |
| PATCH | `/api/pulse-surveys/:id` | `team-pulse:edit` |
| PUT | `/api/pulse-surveys/:id` | `team-pulse:edit` |
| DELETE | `/api/pulse-surveys/:id` | `team-pulse:delete` |
| GET | `/api/pulse-survey-responses` | `team-pulse:view` |
| GET | `/api/pulse-survey-responses/:id` | `team-pulse:view` |
| POST | `/api/pulse-survey-responses` | Any signed-in user |
| PATCH | `/api/pulse-survey-responses/:id` | `team-pulse:edit` |
| PUT | `/api/pulse-survey-responses/:id` | `team-pulse:edit` |
| DELETE | `/api/pulse-survey-responses/:id` | `team-pulse:delete` |
<!-- END:endpoints -->

## Anonymity
Responses always store the respondent (that is how a second response is refused), but for an anonymous survey the API strips `employeeId`, `employee` and the department from every response it returns — list, single response and summary alike. Named surveys show the respondent.

## Known gaps
- None open.

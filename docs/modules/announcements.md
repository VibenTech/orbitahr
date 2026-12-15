# Announcements

**RBAC module:** `announcements` · **Feature flag:** `announcements` · **UI:** Work → Announcements (`/announcements`), with *Feed*, *Scheduled*, *Drafts* and *Analytics* tabs

## Purpose
The company news feed: leadership and HR post updates, everyone reads and reacts, and authors see reach and engagement.

## Actors
| Actor | What they do |
|---|---|
| **Employee / People Manager** | Read the feed, register views, react (`announcements:view`). |
| **HR Manager** | Writes, schedules, publishes, pins and archives announcements; sees analytics. |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Announcement** — title, category, audience (default `all`), body, **pin to top**, **status** (`DRAFT`, `SCHEDULED`, `PUBLISHED`, `ARCHIVED`), author, publish date.
- **Engagement** — each view and reaction is stored as its own record (`AnnouncementView`, `AnnouncementReaction`), so analytics are calculated from real data.

## Workflows
1. **Write** — `POST /api/announcements`. Save as draft, schedule with a publish date, or publish now.
2. **Publish now** — when a post goes live, by being created as or changed to `PUBLISHED`, everyone in its **audience** except the author gets an in-app notification. A **scheduled** post does the same when its publish date arrives; one found more than 24 hours late (the server was down) is published without notifying anyone.
3. **Feed** — ordered pinned first, then newest publish date. Readers only get live posts (published, or scheduled with a publish date that has passed) addressed to their audience; people who can create, edit or approve announcements see every status and audience.
4. **Engage** — `POST /:id/view` records a view and `POST /:id/react` records a reaction. Both only need `announcements:view`.
5. **Analytics** — `GET /api/announcements/analytics`: views over time, reach by department, reaction breakdown.
6. Announcements can be duplicated and bulk archived or deleted.

- **Scheduling** needs a day that hasn't passed (`The publish date cannot be in the past`). Publishing now is always dated now, whatever date the draft or schedule carried.
- **Drafts** — *Continue* reopens the draft in the form.

## Permissions
<!-- BEGIN:defaults announcements -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `announcements` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view (own) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Title, Category, Audience, Body, Views, Reactions, Status.

## Endpoints
<!-- BEGIN:endpoints announcements -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/announcements/analytics` | `announcements:view` |
| GET | `/api/announcements` | `announcements:view` |
| GET | `/api/announcements/:id` | `announcements:view` |
| POST | `/api/announcements` | `announcements:create` |
| POST | `/api/announcements/bulk` | `announcements:delete` |
| POST | `/api/announcements/:id/duplicate` | `announcements:create` |
| POST | `/api/announcements/:id/view` | `announcements:view` |
| POST | `/api/announcements/:id/react` | `announcements:view` |
| PATCH | `/api/announcements/:id` | `announcements:edit` |
| PUT | `/api/announcements/:id` | `announcements:edit` |
| DELETE | `/api/announcements/:id` | `announcements:delete` |
<!-- END:endpoints -->

## Known gaps
- Scheduled posts are published by a job that runs every 5 minutes, so the notification can arrive up to 5 minutes after the publish date. The feed itself shows the post on time.

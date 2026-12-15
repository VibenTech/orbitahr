# Notifications

**RBAC module:** `notifications` · **Feature flag:** `notifications` · **UI:** the bell in the top bar, and Compliance → Notifications (`/notifications`), with *Inbox*, *Mentions*, *Approvals*, *System* and *Archived* tabs

## Purpose
The in-app inbox. Other modules post notifications here (leave decisions, project membership, offboarding, announcements…). They're delivered live in the browser and, where the user allows it, as browser **push notifications**.

## Actors
| Actor | What they do |
|---|---|
| **Every signed-in user** | Reads, marks read, archives and deletes **their own** notifications; turns push on or off for their browser. |
| **Other modules (system)** | Create notifications for users. |

Every route is self-service: each handler only ever touches the caller's own notifications. Reads also require `notifications:view` (every default role has it), so a custom role *can* be denied the module.

## Key concepts
- **Notification** — recipient, title, message, **category** (`SYSTEM`, `MENTION`, `APPROVAL`, `ALERT`), optional action link, read flag, archived flag.
- **Push subscription** — a browser's Web Push endpoint for the user (VAPID).

## How delivery works
1. A module calls the notification service, which stores the notification **and** sends a Web Push to every browser the user has subscribed (best effort; failures are logged, never thrown).
2. **Live unread count** — `GET /api/notifications/stream` is a Server-Sent Events stream that pushes `{ count }` when the unread count changes. It closes after **5 minutes** of inactivity and the client reconnects.
3. **Push setup** — the client fetches the public key (`GET /vapid-key`), subscribes the browser (`POST /subscribe`) and can unsubscribe (`DELETE /subscribe`).

### What currently sends notifications
| Event | Recipient |
|---|---|
| Leave pending manager approval | Manager |
| Leave approved / rejected | Employee |
| Overtime, expense claim or leave encashment filed | Manager (unless they filed it themselves) |
| Overtime or leave encashment approved / rejected | Employee |
| Expense claim approved / rejected / reimbursed | Employee |
| Timesheet rejected (approvals send nothing) | Employee |
| Onboarding started | New hire |
| Offboarding started | Leaving employee |
| Added to a project | New member |
| Task assigned | Assignee |
| Disciplinary action issued | Employee |
| Announcement published | All other workspace members |
| Document signature reminder | Signer |
| New direct or group message | Recipients (push) |

## Inbox actions
List with filters and tabs, unread count, stats per category, mark one or all read, archive one, archive all read, delete one.

## Permissions
<!-- BEGIN:defaults notifications -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `notifications` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view (own) | view (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Title, Body, Category, Time, Read Status.

## Endpoints
<!-- BEGIN:endpoints notifications -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/notifications` | `notifications:view` |
| PUT | `/api/notifications/read-all` | Any signed-in user |
| GET | `/api/notifications/unread-count` | `notifications:view` |
| GET | `/api/notifications/stats` | `notifications:view` |
| GET | `/api/notifications/vapid-key` | Any signed-in user |
| POST | `/api/notifications/subscribe` | Any signed-in user |
| DELETE | `/api/notifications/subscribe` | Any signed-in user |
| GET | `/api/notifications/stream` | Any signed-in user |
| PUT | `/api/notifications/archive-read` | Any signed-in user |
| PUT | `/api/notifications/:id/read` | Any signed-in user |
| PUT | `/api/notifications/:id/archive` | Any signed-in user |
| DELETE | `/api/notifications/:id` | Any signed-in user |
<!-- END:endpoints -->

## Known gaps
- Templates exist for events that nothing sends yet: payslip ready, attendance approved/rejected, interview assigned/feedback/status change, asset assigned/unassigned (in-app; assets do send emails), task due soon, offboarding task assigned and performance review assigned.

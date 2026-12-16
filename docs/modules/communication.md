# Communication

**RBAC module:** `communication` · **Feature flag:** `communication` · **UI:** Work → Communication (`/communication`)

## Purpose
Internal messaging: one-to-one direct messages, group chats, and auto-created channels for departments and projects, with read receipts. Also holds **communication alerts**, broadcast notices shown in the messaging area.

## Actors
| Actor | What they do |
|---|---|
| **Any member with `communication` grants** | Sends direct messages, joins their department and project channels, creates groups, marks messages read. |
| **Group / channel admin** | Adds and removes members, edits settings, deletes the group, and is the only one who can post where *only admins can post* is on. |
| **HR / Super Admin** | Same, plus managing alerts. |

Every role can read and send messages (`view` and `create`) with people in the same workspace. The *Create role* form starts with both ticked, and an admin can untick them. `edit` and `delete` are for managing channels that belong to others.

## Key concepts
- **Direct message** — sender → receiver (users), content up to 4,000 characters, type, read flag.
- **Group** — name, description, **channel type** (`CUSTOM`, `DEPARTMENT`, `PROJECT`), linked department or project, and an *only admins can post* switch. Members have a role (`admin` or `member`).
- **Read receipt** — who read which group message, and when.
- **Alert** — a broadcast notice managed under `/communication/alerts`.

## Workflows
- **Direct messages** — `POST /api/communication/messages` with a receiver **or** a group, not both (`Cannot send to both a user and a group`). Threads are listed per peer, and reading a thread marks it read. **Deleting a conversation** removes it for both people, so it needs `communication:delete`.
- **Teammates** — `GET /teammates` lists people you can message.
- **Department channel** — `POST /groups/channel/department/:departmentId` opens (or creates) the department's channel. You must belong to that department (`You are not a member of this department`). Without this check anyone could join, or become admin of, another department's channel.
- **Project channel** — the same for projects, for project members only (`You are not a member of this project`).
- **Groups** — the creator becomes admin. Initial members are limited to users with an active membership in the workspace. Only admins add or remove members, edit or delete the group; `communication:edit` and `communication:delete` allow editing and deleting any channel in the workspace (`Only group admins can add members`, `Only channel admins can delete this channel`).
- **Posting** — non-members can't post (`You are not a member of this channel`). In admin-only channels, members can't post (`Only admins can send messages to this channel.`).
- **Isolation** — messages are confined to the caller's workspace (covered by the `messageWorkspaceIsolation` integration test).

- **Channel members** — choose people when creating a channel, or open *Members* in its header. Admins add and remove people of the same workspace (`Choose someone from this workspace`); anyone can leave. When the last admin leaves, the longest-standing member becomes admin. Department and project channels fill themselves.
- **Replying** puts the name and a short quote of the original above the reply, as part of the message text.
- **Alerts** are announcements: sending one notifies its audience, and the alert feed leaves out drafts and posts whose date hasn't come.
- **Inbox** — the message icon in the top bar opens a side drawer with direct messages and channels, latest first, and their unread counts. Its search finds chats and colleagues without one; colleagues are also offered when there are no chats yet. Choosing one opens it at the bottom of the screen; *View all* opens the Communication page. The icon needs `communication:view` and the plan feature, and nothing is fetched without them.
- **Chat windows** — a new message opens its conversation at the bottom of any page except Communication itself. It never moves the cursor, and it counts as read only once the person clicks into the window. Up to three fit side by side; a fourth replaces the oldest one not in use. On a phone one shows at a time, and a new message waits as a minimized bar. Messages already waiting at sign-in only show in the inbox count.
- **Unread in channels** — `GET /groups` returns `lastMessage` and `unreadCount`, counting messages from others since the person joined.
- Message and channel notifications open `/communication/direct/:userId` and `/communication/groups/:groupId`.

## Permissions
<!-- BEGIN:defaults communication -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `communication` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, create (all) | view, create (all) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Catalog fields:** Channel, Members, Message Count, Last Message.

## Endpoints
<!-- BEGIN:endpoints communication -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/communication/teammates` | `communication:view` |
| GET | `/api/communication/messages/direct/threads` | `communication:view` |
| PATCH | `/api/communication/messages/direct/read` | `communication:view` |
| GET | `/api/communication/messages/direct/:peerId` | `communication:view` |
| POST | `/api/communication/messages` | `communication:create` |
| PATCH | `/api/communication/messages/:messageId/read` | `communication:view` |
| GET | `/api/communication/groups` | `communication:view` |
| GET | `/api/communication/groups/:groupId` | `communication:view` |
| POST | `/api/communication/groups` | `communication:create` |
| POST | `/api/communication/groups/channel/department/:departmentId` | `communication:create` |
| POST | `/api/communication/groups/channel/project/:projectId` | `communication:create` |
| GET | `/api/communication/groups/:groupId/messages` | `communication:view` |
| PATCH | `/api/communication/groups/:groupId/read` | `communication:view` |
| POST | `/api/communication/groups/:groupId/members` | `communication:create` |
| DELETE | `/api/communication/groups/:groupId/members/:userId` | `communication:create` |
| DELETE | `/api/communication/messages/direct/:peerId` | `communication:delete` |
| PUT | `/api/communication/groups/:groupId` | any of `communication:create`, `communication:edit` |
| DELETE | `/api/communication/groups/:groupId` | any of `communication:create`, `communication:delete` |
| GET | `/api/communication/alerts` | `communication:view` |
| POST | `/api/communication/alerts` | `announcements:create` |
| PUT | `/api/communication/alerts/:id` | `announcements:edit` |
| DELETE | `/api/communication/alerts/:id` | `announcements:delete` |
<!-- END:endpoints -->

## Known gaps
- New messages are fetched every 8 to 10 seconds, not pushed, so a chat window can open a few seconds late.

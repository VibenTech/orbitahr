# Recognition, Awards & Rewards

**RBAC module:** `recognition` (covers kudos, awards and the rewards store) · **Feature flag:** `recognition` · **UI:** Talent → Recognition (`/recognition`)

## Purpose
Peer-to-peer appreciation. Employees send **kudos** that carry points; points can be spent in a **rewards** catalog; HR runs formal **awards** that anyone can nominate colleagues for.

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Gives kudos, sees the feed and leaderboards, nominates colleagues for awards, redeems points for rewards. |
| **People Manager** | Same as an employee. Gives and views kudos across the workspace (`recognition:view/create` at `all`). |
| **HR Manager** | Manages awards and the rewards catalog, approves nominations and redemptions, edits any kudos. |
| **Super Admin** | Everything, including deleting kudos, awards and reward items. |

## Kudos
- **Give** — `POST /api/recognition` with recipient, badge, message (5–500 characters), optional **points** (0–5,000, default **50**) and public/private visibility.
  - The giver needs an employee profile (`You must have an employee profile to give kudos`).
  - You can't recognise yourself (`You cannot give kudos to yourself`).
- **Feed** — `GET /api/recognition` (this workspace's public kudos, plus private kudos the caller gave or received), `GET /me` (kudos I received), `GET /stats`.
- **Leaderboards** — top employees by kudos received over the last N days, and kudos by department over the last 30 days.
- **Edit** — the sender (with the `recognition:create` grant they sent it with), or anyone with `recognition:edit`. **Delete** needs `recognition:delete`.

## Points and the rewards store
- **Earned points** = the sum of `points` on every kudos the employee has received.
- **Spent points** = the sum of points on their redemptions that are `PENDING`, `APPROVED` or `REDEEMED`. Pending requests reserve points, so the same points can't be spent twice.
- **Available** = earned − spent (`GET /api/rewards/balance`).
- **Catalog** — HR maintains reward items (name, description, positive whole-number points cost, active flag).
- **Redeem** — `POST /api/rewards/redemptions`. Refused when there aren't enough points: `Insufficient points. You have 120 pts, this reward costs 500 pts.`
- **Process** — HR sets a redemption to `APPROVED`, `REDEEMED` or `REJECTED` (`recognition:approve`). The processor and time are recorded. A rejected redemption releases its points. `PENDING` can move to any of the three and `APPROVED` to `REDEEMED` or `REJECTED`; `REDEEMED` and `REJECTED` are final. Nobody processes their own request, and the employee is notified of the outcome.

## Awards
- HR creates awards (name, description, criteria, icon, tone, active flag).
- Anyone with `recognition:create` and an employee profile can **nominate** a colleague (`POST /api/awards/:id/nominate`) with a note. The nominee must be in the same workspace.
- HR approves or rejects nominations (`PATCH /api/awards/nominations/:id`, status `APPROVED` or `REJECTED`, needs `recognition:approve`). Those waiting are listed on the Awards tab (`GET /api/awards/nominations`). A nomination is decided once, never by the nominee, and the winner is notified.

## Private kudos
`GET /api/recognition/:id` returns a private kudos only to its giver, its receiver and holders of `recognition:edit`; anyone else gets `404`.

## Permissions
<!-- BEGIN:defaults recognition -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `recognition` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, create (all) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Points. Other catalog fields: Giver, Recipient, Badge, Message, Date.

## Endpoints
<!-- BEGIN:endpoints recognition,awards,rewards -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/recognition` | `recognition:view` |
| GET | `/api/recognition/stats` | `recognition:view` |
| GET | `/api/recognition/leaderboard` | `recognition:view` |
| GET | `/api/recognition/leaderboard/departments` | `recognition:view` |
| GET | `/api/recognition/me` | `recognition:view` |
| POST | `/api/recognition` | `recognition:create` |
| GET | `/api/recognition/:id` | `recognition:view` |
| PATCH | `/api/recognition/:id` | any of `recognition:edit`, `recognition:create` |
| PUT | `/api/recognition/:id` | any of `recognition:edit`, `recognition:create` |
| DELETE | `/api/recognition/:id` | `recognition:delete` |
| GET | `/api/awards` | `recognition:view` |
| GET | `/api/awards/nominations` | `recognition:approve` |
| GET | `/api/awards/:id/nominations` | `recognition:approve` |
| POST | `/api/awards` | `recognition:edit` |
| PUT | `/api/awards/:id` | `recognition:edit` |
| DELETE | `/api/awards/:id` | `recognition:delete` |
| POST | `/api/awards/:id/nominate` | `recognition:create` |
| PATCH | `/api/awards/nominations/:nominationId` | `recognition:approve` |
| GET | `/api/rewards/items` | `recognition:view` |
| POST | `/api/rewards/items` | `recognition:edit` |
| PUT | `/api/rewards/items/:id` | `recognition:edit` |
| DELETE | `/api/rewards/items/:id` | `recognition:delete` |
| GET | `/api/rewards/redemptions` | `recognition:view` |
| POST | `/api/rewards/redemptions` | `recognition:create` |
| PATCH | `/api/rewards/redemptions/:id` | `recognition:approve` |
| GET | `/api/rewards/balance` | `recognition:view` |
<!-- END:endpoints -->

## Known gaps
- Givers choose how many points to attach (up to 5,000) and nothing caps a giver's budget, so points can be inflated between colleagues.

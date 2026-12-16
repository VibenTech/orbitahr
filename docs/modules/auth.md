# Authentication & Sessions

**RBAC module:** none (foundation for every module) · **UI:** `/login`, `/forgot-password`, `/reset-password`, `/profile`

## Purpose
Signs users in to their tenant, keeps them signed in safely, binds every session to one workspace, and lets users manage their password and profile.

## Actors
| Actor | What they do |
|---|---|
| **Any user** | Signs in, refreshes their session, switches workspace, edits their profile, changes or resets their password, signs out. |
| **Admin** (`employee:edit`) | Sets an initial password for an invited employee (`POST /api/employees/:id/set-password`, see [Employees](employee.md)). |

## How sign-in works
1. **Tenant.** In production the tenant is resolved from the subdomain (`<slug>.orbitahr.app` → `X-Tenant-Slug`). In local development the login page has a *Workspace Slug* field, stored in a cookie.
2. **Credentials.** `POST /api/auth/login` with email and password. Wrong email and wrong password give the same answer (`Invalid email or password`), and comparison time is the same for unknown emails so accounts can't be discovered by timing.
3. **Account checks.** The user must be active (`Account is deactivated` / `Invalid or inactive user`) and have an **active workspace membership** (`No active workspace membership for this account`). A user whose employee record has been removed is refused (`Your employee account has been removed…`).
4. **Workspace.** The session is bound to the user's default membership, else their first active one. The employee record is looked up for that workspace.
5. **Tokens.**
   - **Access token** — a JWT signed with `JWT_SECRET`, valid **15 minutes** by default (`JWT_EXPIRES_IN`). Carries user, workspace and tenant.
   - **Refresh token** — valid **7 days**, stored hashed.
6. **Permissions.** The login and profile responses include the user's effective permissions and detailed rules (module, action, scope, fields), which the UI uses to show and hide features. See [RBAC](rbac.md).

### One session per user
A **fresh login drops every other session** of that user (single-session model). Each refresh rotates the token within a "family". **Replaying an old refresh token revokes the whole session** (`Refresh token reuse detected — session revoked`), which protects against stolen tokens.

### Switching workspace
`POST /api/auth/switch-workspace` re-issues tokens for another workspace the user is an active member of (`You are not a member of this workspace`).

## Password management
| Flow | Rules |
|---|---|
| **Forgot password** | `POST /api/auth/forgot-password` always replies *"If an account exists for that email, a reset link has been sent."*, so it never reveals whether an email exists. The emailed link is valid for **60 minutes** and can be used **once**. |
| **Reset password** | `POST /api/auth/reset-password` with token and new password (≥ 8 characters). It **signs the user out everywhere** by deleting all their sessions. An expired or used link gives `This reset link is invalid or has expired`. |
| **Change password** | `POST /api/auth/change-password` while signed in; needs the current password (`Current password is incorrect`). |
| Accounts without a password | An `INVITED` user can't sign in with a password until one is set (`Password login is not enabled for this account`). |

## Rate limits
Login, forgot/reset password and change password are throttled per **account** (default **15 attempts / 15 min**, `AUTH_RATE_LIMIT_MAX_PER_ACCOUNT`) and per **IP** (default **300 / 15 min**, `AUTH_RATE_LIMIT_MAX_PER_IP`). All `/api` traffic also has a general limiter, backed by Redis when available.

## Profile
`GET/PUT /api/auth/profile` — the user's own profile. Field rules apply to what they can change (`Not permitted to edit: …`).

## Endpoints
<!-- BEGIN:endpoints auth,tenant-context -->
| Method | Path | Required permission |
|---|---|---|
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/refresh` | Public |
| POST | `/api/auth/verify-token` | Any signed-in user |
| POST | `/api/auth/forgot-password` | Public |
| POST | `/api/auth/reset-password` | Public |
| GET | `/api/auth/profile` | Any signed-in user |
| PUT | `/api/auth/profile` | Any signed-in user |
| POST | `/api/auth/switch-workspace` | Any signed-in user |
| POST | `/api/auth/change-password` | Any signed-in user |
| POST | `/api/auth/logout` | Any signed-in user |
| GET | `/api/tenant/features` | Any signed-in user |
| GET | `/api/tenant/settings` | Any signed-in user |
| PUT | `/api/tenant/settings` | `settings:edit` |
<!-- END:endpoints -->

`/api/tenant/features` returns the tenant plan's enabled feature flags, which the UI uses to hide modules the plan doesn't include; the API refuses them as well.

## Related
- Platform super-admins (the SaaS operator) use a **separate** login in admin-web, signed with `PLATFORM_JWT_SECRET`. They never sign in to tenant data.

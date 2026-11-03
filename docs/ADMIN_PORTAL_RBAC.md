# Admin portal RBAC

Admin portal access uses platform roles stored in the master database. `PlatformAdmin.cmsRole` remains the separate CMS workflow role (`OWNER`, `EDITOR`, `PUBLISHER`).

## Access profile

`GET /api/platform/auth/me` returns the active admin, assigned portal roles, and the union of their effective permission keys. The permission set is loaded from the database on protected API requests; the fixed `SUPER_ADMIN` JWT claim authenticates the platform account but does not grant application access by itself.

## Platform access endpoints

All endpoints below require platform authentication, `platform_access.manage`, and the existing CMS Owner account-management boundary.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/platform/access/catalog` | List permission keys and labels |
| GET | `/api/platform/access/roles` | List portal roles and assignment counts |
| POST | `/api/platform/access/roles` | Create a custom role |
| PUT | `/api/platform/access/roles/:id` | Update a custom role |
| DELETE | `/api/platform/access/roles/:id` | Delete an unassigned custom role |
| GET | `/api/platform/access/admins` | List platform admins and assigned portal roles |
| PUT | `/api/platform/access/admins/:id/roles` | Replace one admin's portal role assignments |

`GET/POST/PUT/DELETE /api/platform/admins` requires `platform_access.manage` and retains the existing CMS Owner gate. `POST /api/platform/admins` accepts optional `roleIds`; the admin-web UI sends the selected roles (including an empty list for no access), while older callers that omit `roleIds` retain the `Platform Administrator` default. New accounts use CMS `EDITOR` by default.

## Permission groups

- `dashboard.view`
- `tenants.*`: view, create, edit, status, delete, tenant-admin creation and password reset, credential resend, usage, impersonation
- `demo_requests.*`: view, update, resend confirmation, convert
- `marketing.*`: view, lead/campaign management, test send, broadcast
- `mail.*`: view/manage SMTP settings, test connection, view logs
- `cms.access`: enter CMS; CMS workflow checks still apply
- `platform_access.manage`: manage portal roles and assignments; the backend also requires the caller's CMS role to be `OWNER`

## Migration behavior

Existing admins with `cmsRole=OWNER` receive `Platform Owner`; other existing admins receive `Platform Administrator`. The first bootstrapped account receives `Platform Owner`. These roles preserve existing operational access while reserving portal role/account management for current CMS Owners. System roles cannot be edited or deleted; custom roles can be configured in Platform Access.

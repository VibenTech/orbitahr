# OrbitaHR QA test plan

## Goal

Give every active API action and user-facing module a repeatable test for its success path, validation failures, permission boundary, and tenant/workspace isolation. Unit tests cover business rules with controlled database doubles. Integration tests exercise real Express routes and PostgreSQL constraints. Browser-level tests cover the user actions and the request they trigger.

## Execution commands

Run local, database-independent suites with:

```sh
bun run test
```

Run suites that require the local PostgreSQL databases with:

```sh
bun run test:integration
```

The integration suite expects the tenant and master databases configured by `.env` to be available. It must be a required CI job with migrated, isolated test databases; do not point it at a developer's production data.

## Action matrix required for each endpoint

For each mounted route and HTTP method, add a request-level test that proves:

1. Anonymous requests receive the documented 401/403 response.
2. An authenticated user without the module action receives 403; the allowed role succeeds.
3. Valid input reaches the handler and returns the documented response shape.
4. Missing, malformed, boundary, duplicate, and invalid-state input is rejected without partial writes.
5. Missing records return 404; uniqueness/state conflicts return 409 where applicable.
6. A user cannot read or mutate another tenant/workspace's records by changing IDs, filters, or pagination.
7. The operation's side effects (audit record, notification, email, balance, file, or integration call) happen once and only after a successful commit.

Add browser tests for each visible action (create, edit, delete/archive, approve/reject, bulk import/export, filters/search, pagination, settings toggles, and empty/error/loading states). Assert the request payload and the visible result, not only source text.

## Module groups and representative behavior

| Area | Actions to cover | Current starting coverage |
| --- | --- | --- |
| Authentication, workspaces, roles, permissions | login/logout/refresh/reset, workspace switch, role CRUD and assignment, permission denial, revoked membership | Unit coverage plus real-app auth and RBAC E2E workflows |
| People, departments, positions, documents | employee CRUD/duplicate/import, manager and department scope, document upload/access, field redaction | Employee lifecycle/import/scope and document metadata/signature workflows; department/position CRUD and all route gates |
| Time and attendance | check in/out/break, manual corrections, schedules/rosters, device auth, overtime, permissions | Real-app clock, manual entry, approval, schedule, and route gate E2E coverage |
| Leave, expenses, benefits | request/decision/cancel, balances and encashment, reimbursement, enrollment and eligibility | Real-app leave approval, balance/encashment, expense approval/reimbursement/email, benefit enrollment/cancel, plus endpoint gates |
| Payroll and compensation | run/recalculate, payslip access, tax, salary revisions, rounding, effective dates, export | Real-app payroll lifecycle/calculation/export, salary revision, overtime, leave encashment, expenses and benefit enrollment; master-data CRUD and route gates |
| Projects, tasks, assets, notifications | membership/assignment transitions, CRUD, lifecycle changes, filters, notification/email side effects | Project/task lifecycle, asset assignment/maintenance/history/isolation, notification side effects, tenant email settings, resource CRUD and route gates |
| Compliance and people lifecycle | onboarding/offboarding tasks, expiry digests, training/documents, disciplinary/performance | Employee onboarding/offboarding task lifecycle, task-level authorization, exit interview/settlement/termination, disciplinary, performance, succession, recognition, pulse, compliance CRUD and route gates |
| Platform administration and provisioning | tenant lifecycle, admin management, access/impersonation, CMS publication, provision/rollback | Tenant admin, provisioning, database URL, and CMS integration tests |
| Tenant and admin web apps | forms, permission-gated actions, API payloads, error/loading/empty states, responsive interactions | Tenant route/security, query architecture, layout checks; admin CMS/layout checks |

## Current API E2E coverage

The tenant API integration command now applies migrations to a guarded local disposable database and runs the real Express app against PostgreSQL. Its E2E suites include:

- A generated catalog of every mounted tenant API route. The gate matrix checks anonymous and no-permission responses, public/internal/device boundaries, and that junk requests do not cause 5xx responses.
- Dedicated employee creation/import, login activation, employee and manager row scope, 1:1 meeting, onboarding/offboarding task, notification, exit interview, final settlement, and termination workflows.
- Focused asset assignment/return, maintenance/history, and document signature request/reminder/signature workflows. Document object metadata is stubbed at the storage boundary; Postgres and API behavior remain real.
- Hiring and work flows cover job-board secrets/CORS/applications, candidate stage changes, project membership/task/comment transitions, communication groups and direct messages, announcements and reactions.
- Talent and platform flows cover performance reviews/calibration/OKRs, succession readiness, recognition/rewards/awards, anonymous pulse surveys, disciplinary cases, wellness/workforce views, compliance expiry scans, notifications, audit, dashboards, settings, workspaces, biometrics and schedules.
- Shared CRUD contracts for departments, positions, currencies, holidays, leave types/policies, expense categories, payroll components, tax and salary setup, shifts/rosters/devices, benefits/perks, performance and workforce records, hiring, announcements/spaces, document templates/folders, and compliance records.
- Dedicated action flows for authentication/session rotation, workspace switching, roles and permission changes, attendance clock-in/break/checkout and manual approvals, leave approval stages, expense approval/reimbursement, benefit enrollment/cancellation, schedules, projects/tasks/comments, and tenant email preferences and SMTP credential masking.

The route catalog is a broad gate and crash check. It does not prove successful behavior or side effects for every workflow endpoint; those still need module-specific action tests.

## Remaining coverage gaps

- Additional workflow tests are still needed for real MinIO upload transport and file serving, document archive/delete, expense rejection notification, deeper benefit eligibility rules, and external integrations.
- Several shared master-data catalogs are deliberately tenant-wide and therefore skip the cross-workspace CRUD assertion; their ownership and expected visibility should be documented and covered at the service boundary.
- Platform API and provisioning endpoint matrices remain separate work; current tenant E2E coverage does not establish those route actions.
- Browser tests are still needed for the visible create/edit/delete, approval, import/export, filter/search, pagination, settings-toggle, and empty/error/loading interactions.

## Current CI boundary

`bun run test` runs deterministic unit/UI suites. `bun run test:integration` runs database-backed suites separately. Keep each failed case actionable: tests must use unique tenant/rate-limit keys and isolated fixtures, and database-dependent suites must fail clearly when the test database is unavailable.

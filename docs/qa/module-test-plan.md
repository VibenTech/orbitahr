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
| Authentication, workspaces, roles, permissions | login/logout/refresh/reset, workspace switch, role CRUD and assignment, permission denial, revoked membership | Auth service, refresh reuse, middleware, RBAC guardrails, workspace service, isolation tests |
| People, departments, positions, documents | employee CRUD/duplicate/import, manager and department scope, document upload/access, field redaction | Employee service, department validation, document access, field enforcement integration |
| Time and attendance | check in/out/break, manual corrections, schedules/rosters, device auth, overtime, permissions | Attendance calculations, device throttling, schedule/attendance UI checks |
| Leave, expenses, benefits | request/decision/cancel, balances and encashment, reimbursement, enrollment and eligibility | Leave rules/service/balance edits, expense service, integration race tests |
| Payroll and compensation | run/recalculate, payslip access, tax, salary revisions, rounding, effective dates, export | Payroll service/formulas/edge cases, tax scheme, compensation and salary revision integration |
| Projects, tasks, assets, notifications | membership/assignment transitions, CRUD, lifecycle changes, filters, notification/email side effects | Existing project/task/asset route logic plus new email event preference service tests; route action tests still needed |
| Compliance and people lifecycle | onboarding/offboarding tasks, expiry digests, training/documents, disciplinary/performance | Onboarding/offboarding and selected performance service tests; route action tests still needed |
| Platform administration and provisioning | tenant lifecycle, admin management, access/impersonation, CMS publication, provision/rollback | Tenant admin, provisioning, database URL, and CMS integration tests |
| Tenant and admin web apps | forms, permission-gated actions, API payloads, error/loading/empty states, responsive interactions | Tenant route/security, query architecture, layout checks; admin CMS/layout checks |

## Gaps to close

- Most tenant API modules still lack request-level tests that mount the actual router with auth, permission, validation, and tenant DB middleware. Service unit coverage does not prove the endpoint wiring.
- Route-level coverage is especially needed for settings, time clock, departments/positions, schedules/rosters, jobs/interviews, benefits, leave encashment, performance, compliance, documents, notifications, and bulk operations.
- The tenant UI currently has a small source-level suite. Replace source-string checks with component/browser interaction tests as those modules are covered.
- The platform API has only focused tenant-admin and CMS integration coverage. Auth, demos, tenant CRUD, access, metrics, settings, and marketing route actions need endpoint matrices.
- The provisioning engine has provisioning and rollback coverage; add endpoint authorization, malformed payload, duplicate tenant, retry, and partial-failure cases.

## Current CI boundary

`bun run test` runs deterministic unit/UI suites. `bun run test:integration` runs database-backed suites separately. Keep each failed case actionable: tests must use unique tenant/rate-limit keys and isolated fixtures, and database-dependent suites must fail clearly when the test database is unavailable.

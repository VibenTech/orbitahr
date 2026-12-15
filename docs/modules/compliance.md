# Compliance

**RBAC module:** `compliance` · **Feature flag:** `compliance` · **UI:** Compliance → Compliance (`/compliance`)

## Purpose
Keeps the organisation audit-ready. Two parts:
1. **Compliance programme** — company policies, compliance documents, trainings, employee certifications, audit findings and reports, with a single overview.
2. **Country compliance** — which documents each employee must hold for the country they work in (ID, work permit, tax forms…), employee uploads and HR verification, visa tracking, and **automatic expiry alerts**.

## Actors
| Actor | What they do |
|---|---|
| **HR / compliance officer** | Maintains policies and records, defines country requirements, uploads and verifies employee documents, tracks visas. |
| **Approver** (`compliance:approve`) | Verifies or rejects an employee's compliance document. |
| **Super Admin** | Everything, including delete. |
| **Scheduler (machine)** | Calls the daily expiry scan with a shared secret. |

Employees and People Managers have no `compliance` access by default.

## Compliance programme
One generic CRUD API serves six record types, each scoped to the workspace and soft-deleted:

| Record | Base path |
|---|---|
| Policies (+ overview, audit findings) | `/api/compliance` |
| Compliance documents | `/api/compliance-documents` |
| Trainings | `/api/compliance-trainings` |
| Employee certifications | `/api/employee-certifications` |
| Audit findings | `/api/audit-findings` |
| Reports | `/api/compliance-reports` |

Every record type supports list, get, create, duplicate, edit, bulk actions and delete.

A new workspace starts **empty**: no sample policies, people, trainings or scores are created. The compliance **score** is empty until there's an active policy that requires acknowledgement; last/next audit dates come from real findings and reports. Input is checked (`400` with a readable message): names required, dates valid and in order, percentages 0–100, certifications linked to a real employee (`employeeId`), and a policy name + version can't repeat, deleted ones included. Certification status follows its dates. `GET /api/compliance/overview` aggregates all of them for the dashboard. `POST /api/compliance/audit` records an audit finding.

## Country compliance
| Step | Endpoint | Permission |
|---|---|---|
| Define what each country requires (document type, mandatory, whether it expires) | `/api/country-compliance/requirements` | `compliance:view/create/edit/delete` |
| See which documents an employee must provide | `GET /employees/:employeeId/required-documents` | `compliance:view` |
| Upload an employee's document | `POST /employees/:employeeId/docs` | `compliance:edit` |
| Verify or reject it | `PATCH /docs/:docId/verify` | `compliance:approve` |
| Track visas | `/api/country-compliance/visas` | `compliance:view` / `edit` |
| Overview | `GET /api/country-compliance/overview` | `compliance:view` |

**Document status:** `PENDING` → `UNDER_REVIEW` → `VERIFIED` or `REJECTED`; `EXPIRED` once past its expiry date.

### Expiry alerts
`POST /api/internal/jobs/document-expiry-scan` is called once per tenant per day by an external scheduler. It sends `X-Tenant-Slug` plus the `X-Internal-Job-Secret` header; there's no user login. It:
1. finds employee compliance documents and visa records expiring within **90 days** or already expired;
2. groups them into **90 / 60 / 30-day** windows plus *expired*;
3. emails one digest to the workspace's **Super Admins and HR Managers** (if document-expiry emails are enabled in [email settings](settings.md)).

### Country compliance checks
The country whose rules apply comes from the employee's office (a code like `PK` or a country name), else their work location. Visa and document records must belong to an employee in the workspace, expiry can't be before issue, file links must be `http(s)` or a path, and updates by ID stay inside the workspace. Verifying an unknown document returns `404`.

## Permissions
<!-- BEGIN:defaults compliance -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `compliance` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | — | — |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive field:** Audit Findings. Other catalog fields: Policy, Version, Effective Date, Acknowledged %, Owner.

## Endpoints
<!-- BEGIN:endpoints compliance,countryComplianceRoutes,internalJobs -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/compliance/overview` | `compliance:view` |
| POST | `/api/compliance/audit` | `compliance:create` |
| GET | `/api/compliance` | `compliance:view` |
| GET | `/api/compliance/:id` | `compliance:view` |
| POST | `/api/compliance` | `compliance:create` |
| POST | `/api/compliance/:id/duplicate` | `compliance:create` |
| POST | `/api/compliance/bulk` | `compliance:edit` |
| PATCH | `/api/compliance/:id` | `compliance:edit` |
| PUT | `/api/compliance/:id` | `compliance:edit` |
| DELETE | `/api/compliance/:id` | `compliance:delete` |
| GET | `/api/compliance-documents` | `compliance:view` |
| GET | `/api/compliance-documents/:id` | `compliance:view` |
| POST | `/api/compliance-documents` | `compliance:create` |
| POST | `/api/compliance-documents/:id/duplicate` | `compliance:create` |
| POST | `/api/compliance-documents/bulk` | `compliance:edit` |
| PATCH | `/api/compliance-documents/:id` | `compliance:edit` |
| PUT | `/api/compliance-documents/:id` | `compliance:edit` |
| DELETE | `/api/compliance-documents/:id` | `compliance:delete` |
| GET | `/api/compliance-trainings` | `compliance:view` |
| GET | `/api/compliance-trainings/:id` | `compliance:view` |
| POST | `/api/compliance-trainings` | `compliance:create` |
| POST | `/api/compliance-trainings/:id/duplicate` | `compliance:create` |
| POST | `/api/compliance-trainings/bulk` | `compliance:edit` |
| PATCH | `/api/compliance-trainings/:id` | `compliance:edit` |
| PUT | `/api/compliance-trainings/:id` | `compliance:edit` |
| DELETE | `/api/compliance-trainings/:id` | `compliance:delete` |
| GET | `/api/employee-certifications` | `compliance:view` |
| GET | `/api/employee-certifications/:id` | `compliance:view` |
| POST | `/api/employee-certifications` | `compliance:create` |
| POST | `/api/employee-certifications/:id/duplicate` | `compliance:create` |
| POST | `/api/employee-certifications/bulk` | `compliance:edit` |
| PATCH | `/api/employee-certifications/:id` | `compliance:edit` |
| PUT | `/api/employee-certifications/:id` | `compliance:edit` |
| DELETE | `/api/employee-certifications/:id` | `compliance:delete` |
| GET | `/api/audit-findings` | `compliance:view` |
| GET | `/api/audit-findings/:id` | `compliance:view` |
| POST | `/api/audit-findings` | `compliance:create` |
| POST | `/api/audit-findings/:id/duplicate` | `compliance:create` |
| POST | `/api/audit-findings/bulk` | `compliance:edit` |
| PATCH | `/api/audit-findings/:id` | `compliance:edit` |
| PUT | `/api/audit-findings/:id` | `compliance:edit` |
| DELETE | `/api/audit-findings/:id` | `compliance:delete` |
| GET | `/api/compliance-reports` | `compliance:view` |
| GET | `/api/compliance-reports/:id` | `compliance:view` |
| POST | `/api/compliance-reports` | `compliance:create` |
| POST | `/api/compliance-reports/:id/duplicate` | `compliance:create` |
| POST | `/api/compliance-reports/bulk` | `compliance:edit` |
| PATCH | `/api/compliance-reports/:id` | `compliance:edit` |
| PUT | `/api/compliance-reports/:id` | `compliance:edit` |
| DELETE | `/api/compliance-reports/:id` | `compliance:delete` |
| GET | `/api/country-compliance/requirements` | `compliance:view` |
| POST | `/api/country-compliance/requirements` | `compliance:create` |
| PATCH | `/api/country-compliance/requirements/:id` | `compliance:edit` |
| DELETE | `/api/country-compliance/requirements/:id` | `compliance:delete` |
| GET | `/api/country-compliance/employees/:employeeId/docs` | `compliance:view` |
| GET | `/api/country-compliance/employees/:employeeId/required-documents` | `compliance:view` |
| POST | `/api/country-compliance/employees/:employeeId/docs` | `compliance:edit` |
| PATCH | `/api/country-compliance/docs/:docId/verify` | `compliance:approve` |
| GET | `/api/country-compliance/visas` | `compliance:view` |
| POST | `/api/country-compliance/visas` | `compliance:edit` |
| GET | `/api/country-compliance/overview` | `compliance:view` |
| POST | `/api/internal/jobs/document-expiry-scan` | Machine — `X-Internal-Job-Secret` |
<!-- END:endpoints -->

## Known gaps
- Employees can't upload or view their own compliance documents by default (no `compliance` grant). HR uploads on their behalf.
- The expiry scan relies on an external scheduler being configured per tenant. The in-process cron manager has no jobs registered.
- Policy acknowledgement % is stored on the policy; there's no per-employee acknowledgement flow.

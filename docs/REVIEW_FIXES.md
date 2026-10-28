# Main-branch review fixes

The existing API paths are retained with these corrected behaviors:

- Provisioning failures roll back only resources created by that attempt. Existing secret files are never overwritten. Database URL credentials are percent-encoded.
- Local tenant-web SMTP, campaign, subscriber, tenant administration, and resend handlers verify the session with tenant-api and require `settings:view` for reads or `settings:edit` for writes. The public demo submission endpoint remains public.
- Upstream connection failures return `502`; proxy timeouts return `504`. Login never creates a simulated session.
- `/forgot-password` and `/reset-password` are public pages.
- Platform-created administrators receive an active workspace membership and the seeded organization-wide Super Admin assignment. Missing bootstrap data aborts creation.
- Platform password resets target the registry's `adminEmail` and revoke its refresh sessions and outstanding password-reset links transactionally.
- Impersonation selects the designated administrator's live membership and signs a 15-minute workspace-scoped JWT. Tenant-web exchanges it through `/api/auth/impersonate` only after server verification and clears any previous refresh session.
- Leave approvals, reversals, and archive/delete refunds commit atomically under serializable isolation, with retries for serialization conflicts. Restricted balances also use a conditional debit. Restored refunded requests remain cancelled.
- Payslip JSON applies payroll field permissions to scalar values and nested amounts. The fixed PDF layout returns `403` if it would reveal a restricted financial field.
- Payroll selects the compensation interval containing `runDate` (UTC calendar day; inclusive start, exclusive end), including closed historical rows.

## Regression checks

Run the web and platform handler/unit checks from the repository root:

```sh
bun test apps/tenant-web/tests/security-routes.test.ts services/platform-api/tests/tenantAdminService.test.ts
bun test services/provisioning-engine/tests/databaseUrl.test.ts services/provisioning-engine/src/provision.test.ts
```

The opt-in PostgreSQL tests require isolated disposable databases with the tenant/master migrations applied. They create their own fixtures and remove them afterward; do not point provisioning tests at a production server, because they deliberately exercise database/role rollback.

```sh
REVIEW_FIXES_DATABASE_URL='<isolated-tenant-test-url>' REDIS_URL='' \
  bun test --preload ./services/tenant-api/src/__tests__/setup.ts \
  services/tenant-api/src/__tests__/reviewFixesIntegration.test.ts

REVIEW_PROVISIONING_MASTER_URL='<isolated-master-test-url>' \
REVIEW_PROVISIONING_POSTGRES_URL='<isolated-superuser-postgres-url>' \
  bun test services/provisioning-engine/tests/provisionRollback.integration.test.ts
```

The database tests exercise concurrent approvals/cancellations, competing debits, future salary boundaries, administrator membership/grants, password-reset session revocation, and preservation of pre-existing provisioning resources. The web tests use mocked upstream responses and failures; they do not establish live-provider availability.

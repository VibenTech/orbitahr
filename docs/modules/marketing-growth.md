# Marketing & Growth Hub

The platform workspace at `/marketing` contains Overview, Leads, Audiences, Campaigns, Automations, and Reports. Audiences and Automations require access to all leads. The workspace refreshes operational data every 15 seconds.

## Daily workflow

1. Assign incoming enquiries to a platform user.
2. Record sales stage, notes, demo time, and the next follow-up. Tasks can be completed or reopened.
3. Keep subscription preference separate from sales stage. A demo request alone does not subscribe someone to marketing.
4. Select a published Email Template, saved audience, and contact group for a campaign.
5. Review eligible/excluded counts and a personalized desktop/mobile preview, send a test, then approve.
6. Queue immediately or choose a future local time. The server stores UTC timestamps.
7. Inspect recipient results, pause/resume, cancel remaining messages, or retry definitively failed recipients.

## Leads and attribution

Contacts are deduplicated by normalized email. Import accepts up to 500 CSV records per request; existing contacts are returned without changing their preferences. Export includes up to 10,000 accessible contacts. Sales stages are New, Contacted, Demo booked, Demo completed, Tenant created, Paying, and Lost. Paying is an explicitly maintained sales stage, not verified billing revenue.

Contacts link to demo requests and tenants. Public demo/contact forms capture leads as not subscribed and preserve existing preferences. Demo conversions and matching tenant creation link the tenant and stop prospect follow-ups. A contact can also be linked to a tenant and originating campaign in its detail dialog. Reports use that explicit attribution and recorded stage changes; they do not infer revenue or inbox delivery.

## Permissions

`marketing.view` opens the hub. Without `marketing.view_all_leads`, contact lists, detail records, tasks, exports, and lead reports are limited to contacts assigned to the current user.

Individual grants cover creating/importing leads, editing leads/notes, assigning owners, managing tasks, exporting, managing audiences, composing campaigns, testing, approval, broadcasting, and managing automations. Existing `marketing.manage_leads`, `marketing.manage_campaigns`, and `marketing.broadcast` roles retain compatible access. System roles receive the new grants through the migration.

## Campaign delivery

Campaign HTML and variables are copied from a published template when saving the draft. Editing a draft resets its test and approval. Queueing atomically freezes content and recipient personalization; a second queue request is rejected. Current subscription status is checked again immediately before each dispatch.

The worker uses PostgreSQL recipient records, atomic claims, and bounded retries. It starts with the platform API. `MARKETING_WORKER_ENABLED=false` disables it. `MARKETING_SEND_INTERVAL_MS` defaults to 2000 (minimum 1000), processing one recipient per interval per API instance. Set provider-compatible limits for the number of worker instances in deployment.

SMTP and Resend must be configured through the existing mailing system. Campaigns cannot succeed through the development stream transport. Resend receives a stable idempotency key. Abandoned dispatches and ambiguous SMTP DATA outcomes become `UNCERTAIN`; they are not automatically resent. Confirm their outcome in SMTP logs before preparing another send. `ACCEPTED` means provider acceptance, not confirmed inbox delivery. Verified delivery, bounce, complaint, open, and click webhooks are not part of this release; opens/clicks are deliberately omitted from reports.

Marketing emails include signed unsubscribe links and one-click unsubscribe headers. Configure `PLATFORM_WEB_URL` to the publicly reachable platform origin and `PLATFORM_JWT_SECRET` for signing. GET displays a confirmation; POST unsubscribes and stops pending email automations. Marketing preferences do not affect account/service notifications.

## Automations

Three paused starter recipes cover new-enquiry contact, demo follow-up, and customer onboarding. Edit a paused rule to choose its task owner or published template, review it, and activate it. Each rule enrolls once per contact on future matching events. Multiple rules with different delays form a sequence.

Triggers: new lead, demo booked, demo completed, tenant created. Actions: create a due follow-up task or queue a personalized template email after a delay. Prospect rules exit on tenant creation, paying, or lost stages. Email rules also respect subscription status. Deactivation cancels pending runs and remaining queued emails; an in-flight SMTP request may finish. Editing requires stopping the rule first. Re-enabling does not replay skipped runs.

## Database and validation

Apply the master migrations and regenerate the Prisma client before starting the new API:

```
bun run db:migrate:master
bun run db:generate
```

The migration links existing contacts with matching demos/tenants and removes the old automatic demo subscription where no opt-in was recorded. It does not invent marketing consent.

Checks:

```
bun test services/platform-api/tests/marketingGrowth.test.ts
bun test apps/admin-web/tests/marketing-data.test.ts
RUN_MARKETING_DB_TESTS=1 bun --env-file=.env test services/platform-api/tests/marketingGrowth-db.integration.test.ts
```

The database workflow check uses test-only fixtures in a transaction that always rolls back, with email transport mocked. Run it separately from other mocked suites.

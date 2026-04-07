# Security Review Skill

## Trigger
Auto-invoke when: changes touch `middleware/`, `routes/`, `controllers/`, `prisma/schema.prisma`, or files containing `password`, `jwt`, `token`, `auth`, `role`.

## What to Check

### Authentication & Authorization
- JWT middleware applied to all non-public routes
- `authorize()` role guard on admin/hr/manager-only endpoints
- Token expiry is set (check `jsonwebtoken` sign options)
- No JWT secret hardcoded — must come from `process.env.JWT_SECRET`

### Data Exposure
- `password` field never returned in any API response
- Prisma `select` used to explicitly list safe fields
- No sensitive env vars logged

### Input Validation
- All POST/PUT routes have `express-validator` chains
- `validationResult` checked before processing
- No raw user input concatenated into queries

### Prisma / SQL
- All DB access via Prisma ORM — no raw SQL with user input
- `prisma.$executeRaw` / `$queryRaw` only with parameterized queries

### Rate Limiting
- `express-rate-limit` applied globally in `app.ts`
- Auth endpoints have stricter limits

### CORS
- `FRONTEND_URL` env var used — not wildcard `*` in production

## Output
List each issue with: file path, line reference, severity (Critical/High/Medium), and fix recommendation.

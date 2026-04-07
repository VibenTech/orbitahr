# Deploy Skill

## Trigger

Auto-invoke when: user mentions "deploy", "production", "release", "Docker build", or asks about environment setup.

## Pre-Deploy Verification Steps

1. **Environment check** — verify all required env vars are set:
   - `DATABASE_URL`, `JWT_SECRET`, `PORT`, `NODE_ENV`, `FRONTEND_URL`, `RESEND_API_KEY`

2. **Build validation**:

   ```bash
   cd backend && bun run build
   cd frontend && bun run build
   ```

3. **Database migrations**:

   ```bash
   cd backend && bunx prisma migrate deploy
   ```

4. **Docker build** (if using containers):

   ```bash
   docker compose build
   docker compose up -d
   ```

5. **Health check**:
   ```bash
   curl http://localhost:3001/health
   ```

## Rollback Plan

- Keep previous Docker image tagged (e.g., `worksyncpro-backend:prev`)
- DB rollback: `bunx prisma migrate resolve --rolled-back <name>`

## Post-Deploy

- Verify `/health` endpoint returns `{ status: "ok" }`
- Test login flow with demo accounts
- Check Resend email delivery for onboarding flows

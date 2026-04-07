# /project:deploy

Guide through deploying WorkSyncPro.

## Pre-deployment Checklist

- [ ] `NODE_ENV=production` set
- [ ] `JWT_SECRET` is a strong random string (not default)
- [ ] `DATABASE_URL` points to production DB
- [ ] `FRONTEND_URL` set to production domain (for CORS)
- [ ] `RESEND_API_KEY` configured for email
- [ ] Prisma migrations applied: `bunx prisma migrate deploy`
- [ ] Frontend build passes: `cd frontend && bun run build`
- [ ] Backend build passes: `cd backend && bun run build`

## Docker Compose (local / staging)
```bash
docker compose up --build -d
```

## Database Migration (production)
```bash
cd backend
bunx prisma migrate deploy   # run pending migrations
bun run db:seed              # only on first deploy
```

## Health Check
```
GET http://your-domain:3001/health
```
Expected: `{ status: "ok" }`

## Rollback
- Revert to previous Docker image tag
- Run `bunx prisma migrate resolve --rolled-back <migration-name>` if DB migration failed

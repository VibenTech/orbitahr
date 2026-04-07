# WorkSyncPro — Claude Instructions

## Project Overview
WorkSyncPro is a full-stack HRMS (Human Resource Management System) with:
- **Backend**: `backend/` — Bun + Express.js + TypeScript + PostgreSQL + Prisma ORM
- **Frontend**: `frontend/` — Next.js 14 (App Router) + TypeScript + Radix UI (shadcn/ui)
- **Infra**: Docker Compose for local dev, Resend for emails

## Critical: Use Bun, Not Node/npm/pnpm
- Always use `bun` / `bunx` — never `node`, `npm`, `npx`, or `pnpm`
- Frontend uses Next.js scripts (`next dev`, `next build`) — run via `bun run dev`

## Build & Dev Commands

### Backend (`cd backend`)
```bash
bun run dev          # dev server with hot reload
bun run start        # production
bun run build        # compile to dist/
bunx prisma generate # generate Prisma client
bunx prisma db push  # push schema to DB
bun run db:seed      # seed demo data
bun run db:setup     # full DB setup
bun run db:studio    # open Prisma Studio
```

### Frontend (`cd frontend`)
```bash
bun run dev          # Next.js dev server (port 3000)
bun run build        # production build
bun run lint         # ESLint
```

### Full Stack
```bash
docker compose up    # starts all services
```

## Architecture

### Backend Structure
```
backend/src/
  config/       # DB, env, Resend config
  controllers/  # Route handlers (thin — delegate to services)
  middleware/   # Auth (JWT), rate limiting, validation
  routes/       # Express routers
  services/     # Business logic (fat — all logic goes here)
  types/        # TypeScript interfaces/types
  utils/        # seed.ts, db-setup.ts, helpers
  jobs/         # node-cron scheduled jobs
  app.ts        # Express app setup
  server.ts     # Server entry point
```

### Frontend Structure
```
frontend/
  app/          # Next.js App Router pages
  components/   # Shared UI components (shadcn/ui based)
  hooks/        # Custom React hooks
  lib/          # Utilities, API client helpers
  styles/       # Global CSS
```

## Key Conventions

### Backend
- Controllers stay thin — extract all logic to services
- All routes require JWT middleware except `/api/auth/login`, `/api/auth/register`, `/health`
- Use `express-validator` for all input validation in routes
- Roles: `ADMIN > HR > MANAGER > EMPLOYEE` — check with role middleware
- Prisma queries go in services, never in controllers or routes
- Use `bcryptjs` for passwords, `jsonwebtoken` for JWT
- Error responses: `{ success: false, message: string, errors?: array }`
- Success responses: `{ success: true, data: any, message?: string }`

### Frontend
- App Router only — no Pages Router patterns
- Use shadcn/ui components from `components/ui/`
- Custom hooks in `hooks/` for API calls and state
- `lib/` for API client (fetch wrappers pointing to `http://localhost:3001`)

### Database (Prisma)
- Schema at `backend/prisma/schema.prisma`
- After schema changes: `bunx prisma generate` then `bunx prisma db push`
- Main models: Company, Department, User, Attendance, LeaveRequest, Payroll, Project, Task, Message, Group

## Roles & Access
| Role     | Access Level |
|----------|-------------|
| ADMIN    | Full access — all companies, users, payroll |
| HR       | Employees, attendance, payroll, job postings |
| MANAGER  | Own department — team, projects, tasks |
| EMPLOYEE | Own profile, attendance, assigned tasks, leave requests |

## Security Rules
- Never expose password hashes in API responses (use Prisma `select` to omit)
- Rate limiting is applied globally — don't bypass it in tests
- JWT secret comes from `JWT_SECRET` env var — never hardcode
- CORS is restricted to `FRONTEND_URL` env var in production

## Environment Variables (backend `.env`)
```
DATABASE_URL=postgresql://...
JWT_SECRET=...
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
RESEND_API_KEY=...
```

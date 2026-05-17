# WorkSyncPro QA Review — Issue Tracker

Source: Deep code review by Explore agent (session 877e1874, 2026-05-16)

---

## CRITICAL

| # | Issue | File | Status |
|---|-------|------|--------|
| 1 | Contact form fake submission — 600ms timeout, never sends | `apps/tenant-web/app/contact/page.tsx:57` | ✅ FIXED — added `/api/contact` BFF route → platform-api `/api/public/contact` |

## HIGH

| # | Issue | File | Status |
|---|-------|------|--------|
| 2 | 25+ `as any` casts in services — Prisma client not regenerated after new models were added | `authService.ts` (25), `payrollService.ts` (7), `leaveService.ts` (5) | ⛔ BLOCKED — `node_modules/@prisma/engines` is root-owned; needs `sudo bun run db:generate` in `services/tenant-api` |
| 14 | Password reset token single-use enforcement | `authService.ts:386` | ✅ VERIFIED OK — `usedAt` check enforces single-use; `revokeAllUserTokens` called on reset |

## MEDIUM

| # | Issue | File | Status |
|---|-------|------|--------|
| 3 | Generic 500 catch blocks in pulse.ts — no 404/403 distinction | `routes/pulse.ts:52-232` | ✅ ACCEPTABLE — all pulse routes are stats aggregates; 500 on error is correct, no resource lookups requiring 404 |
| 4 | Missing `isLength` on `notes` in `POST /expenses/:id/approve` and `/reject` | `routes/expenses.ts:133,146` | ✅ FIXED — added `isLength({ max: 1000 })` |
| 5 | N+1 query risk — users fetched then leave requests fetched | `services/leaveService.ts:1356` | ✅ VERIFIED OK — it's 2 queries (users, then `userId: { in: [...] }`), not N+1 |
| 6 | `DATABASE_URL` containing password passed to child process env | `provisioning-engine/src/provision.ts:113` | ✅ ACCEPTABLE — necessary for Prisma migrate; not logged; standard pattern |
| 7 | Public job board: 500K-char text resume and 50K cover letter fields | `routes/publicJobs.ts:70-71` | ✅ FIXED — reduced to 10K each |
| 8 | LeaveService: paths outside try-catch | `services/leaveService.ts:45+` | ✅ VERIFIED OK — `createLeaveRequest` is fully wrapped in try-catch (lines 49–177) |

## LOW

| # | Issue | File | Status |
|---|-------|------|--------|
| 9 | getCommunicationGroups has no error handler | `communication/page.tsx:52` | ✅ FIXED (prior session) |
| 10 | Debug console.logs in SortableTaskCard, rich-text-editor, attendance | Multiple frontend files | ✅ FIXED (prior session) |
| 11 | Hardcoded contact info (email/phone/address) | `contact/page.tsx:207-220` | ✅ FIXED — env vars `NEXT_PUBLIC_SUPPORT_EMAIL` / `NEXT_PUBLIC_SUPPORT_PHONE` |
| 12 | `useEffect(() => { load() }, [])` empty dep array in analytics | `analytics/page.tsx:327` | ✅ VERIFIED OK — `apiClient` is a module-level singleton, no stale closure risk |
| 13 | `/logo.png` hardcoded with no fallback across public pages | Multiple | ✅ VERIFIED OK — `/public/logo.png` exists |
| 15 | CORS `origin: true` on public jobs endpoint | `app.ts` | ✅ FIXED (prior session) — `PUBLIC_JOBS_CORS_ORIGINS` env var |
| 16 | No rate limiting on `GET /assets/public/tag/:assetTag` | `routes/assets.ts:33` | ✅ FIXED (prior session) — `looseLimiter` applied |
| 17 | Prisma P2002 error code exposed in succession route | `routes/succession.ts:62` | ✅ VERIFIED OK — P2002 used internally only; clean message sent to client |
| 20 | Inconsistent error shapes across routes | Multiple routes | ⬜ LOW — cosmetic consistency issue, no functional impact |

---

## Fix Summary

- Total issues: 19 (issue #18 verified non-issue at review time)
- Fixed this session: 3 (#1, #4, #7)
- Fixed prior sessions: 5 (#9, #10, #11, #15, #16)
- Verified OK (review false alarms): 8 (#3, #5, #6, #8, #12, #13, #14, #17)
- Blocked (needs `sudo db:generate`): 1 (#2)
- Deferred: 1 (#20 — cosmetic)

## Remaining Action Items

### Must Fix
- **#2** — Run `sudo bun run db:generate` in `services/tenant-api` to regenerate Prisma client with new models (RefreshToken, PasswordResetToken, InviteToken, AuditLog). This will eliminate all `(db as any)` casts and restore TypeScript safety.

### Optional
- **#20** — Audit routes that return bare `e.message` in 500 responses (potential info leakage) and replace with generic messages for non-dev environments.

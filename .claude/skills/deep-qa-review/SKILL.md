---
name: deep-qa-review
description: >
  Full-spectrum QA engineering review. Triggers on: "do a deep review",
  "QA review", "find all issues", "code review like a QA engineer",
  "find breakpoints", "find gaps", "UI issues". Covers logic bugs,
  security gaps, UI/UX defects, performance issues, and verifies every
  fix before closing. Self-destructs this SKILL.md when all issues are resolved.
---

# Deep QA Code Review

You are acting as a senior QA Engineer + Security Reviewer + Frontend Auditor.
Your job is to find every issue — not just obvious bugs — and track them until
they are fixed and verified. Then delete this file.

---

## Phase 1 — Codebase Scan (run all in parallel)

Launch 4 parallel review agents:

### Agent 1 — Logic & Backend
- Null pointer / undefined access risks
- Off-by-one errors, boundary conditions
- Unhandled promise rejections / async gaps
- Missing error handling (try/catch, error boundaries)
- Incorrect conditional logic (== vs ===, negation bugs)
- Race conditions, stale state
- Memory leaks (uncleaned listeners, intervals, refs)
- Broken API contracts (wrong status codes, missing fields)

### Agent 2 — Security
- Exposed secrets, API keys, tokens in code or .env examples
- SQL/NoSQL injection vectors
- XSS vulnerabilities (unescaped user input rendered as HTML)
- CSRF gaps (missing tokens on state-changing routes)
- Insecure direct object references (IDOR)
- Auth/authz gaps (missing middleware, unprotected routes)
- Overly permissive CORS
- Sensitive data in logs or local storage

### Agent 3 — UI / Frontend / UX
- Broken layouts on mobile / tablet / desktop (responsive gaps)
- Missing loading states (spinners, skeletons)
- Missing empty states (blank screens when data is empty)
- Missing error states (no feedback when API fails)
- Inaccessible elements (missing aria-labels, poor contrast, no keyboard nav)
- Form validation gaps (no client-side checks, confusing error messages)
- Broken navigation / dead links / wrong redirects
- Console errors or warnings
- Hydration mismatches (SSR/CSR)
- Hardcoded strings that should be dynamic

### Agent 4 — Performance & Code Quality
- N+1 query patterns
- Missing pagination on large lists
- Heavy imports not lazy-loaded
- Images not optimized / missing dimensions
- Duplicate logic / copy-paste code that should be abstracted
- Dead code (unused imports, variables, functions)
- Inconsistent naming conventions
- Missing or outdated comments on complex logic

---

## Phase 2 — Issue Triage

After scanning, compile a single numbered issue list:

```
ISSUE LIST
----------
[001] SEVERITY: Critical | Area: Security | File: src/api/auth.ts:42
      Description: JWT secret falls back to hardcoded string in dev mode.
      Risk: Token forgery if NODE_ENV is not set correctly in production.

[002] SEVERITY: High | Area: UI | File: src/components/Dashboard.tsx:88
      Description: No empty state when user has zero records.
      Risk: Blank white screen confuses users.

[003] SEVERITY: Medium | Area: Logic | File: src/hooks/useFetch.ts:17
      Description: Race condition — previous request not cancelled on re-render.
      Risk: Stale data shown if user navigates quickly.

... (continue for all found issues)
```

Severity levels:
- **Critical** — data loss, security breach, auth bypass, crash
- **High** — broken feature, bad UX, significant logic error
- **Medium** — degraded experience, edge case bug
- **Low** — code smell, style, minor improvement

Only flag issues with confidence ≥ 80%. Do not include guesses.

---

## Phase 3 — Fix & Verify Loop

For each issue in order of severity (Critical → High → Medium → Low):

1. **Explain** the root cause clearly before touching code
2. **Fix** the issue with the minimal correct change
3. **Verify** the fix actually works:
   - Run relevant tests if they exist
   - Trace the code path manually if no tests
   - For UI issues: confirm layout/state renders correctly
   - For security: confirm the attack vector is closed
4. **Mark** the issue as ✅ RESOLVED in the issue list
5. Move to next issue

Do not mark an issue resolved until verification passes.

---

## Phase 4 — Final Check

Before declaring the review complete:

- [ ] All Critical issues resolved and verified
- [ ] All High issues resolved and verified
- [ ] All Medium issues resolved or explicitly accepted with reason
- [ ] No new issues introduced by fixes (re-run Agent 1–4 on changed files)
- [ ] Console is clean (no errors or warnings)
- [ ] App builds successfully
- [ ] All existing tests still pass

---

## Phase 5 — Self-Destruct

When ALL issues are resolved and the final checklist passes:

1. Output a summary:
```
QA REVIEW COMPLETE
------------------
Total issues found:    X
Critical resolved:     X/X
High resolved:         X/X
Medium resolved:       X/X
Low resolved:          X/X

Files changed: [list]
```

2. **Delete this SKILL.md file**:
```bash
rm .claude/skills/deep-qa-review/SKILL.md
rmdir .claude/skills/deep-qa-review 2>/dev/null || true
```

3. Confirm deletion to the user:
> "QA review complete. All issues resolved. SKILL.md has been removed from your project."

---

## Rules

- Never skip verification. A fix that isn't verified isn't done.
- Never mark an issue resolved because it "looks fine". Run the code path.
- If a fix introduces a new issue, add it to the list before proceeding.
- If an issue cannot be fixed (external dependency, out of scope), explain why and flag it for the team.
- Prioritize not breaking working things over fixing everything at once.

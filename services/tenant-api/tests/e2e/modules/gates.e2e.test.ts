/**
 * Gate coverage for EVERY tenant-api endpoint, generated from the static route
 * catalog (scripts/lib/routeCatalog.ts) so a new route is covered the moment it
 * is mounted — no test to remember to write.
 *
 *  - permission-gated  → 401 without a token, 403 for a member holding no permissions,
 *                        and never a 5xx for a Super Admin sending junk ids / empty bodies
 *  - signed-in only    → 401 without a token, never a 5xx
 *  - public            → reachable without a token, never a 5xx
 *  - apply-secret      → 401 without the job-board secret
 *  - machine           → refused without X-Internal-Job-Secret
 *  - device            → refused without a registered serial number
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, request, type World } from '../harness';
import { allRoutes, type RouteEntry } from '../../../../../scripts/lib/routeCatalog';

const ROUTES = allRoutes();

/** Long-lived streams can't be probed with a plain request. */
const SKIP = new Set(['GET /api/notifications/stream']);

/** Documented non-2xx answers that are correct behaviour, not crashes. */
const EXPECTED_UNAVAILABLE: Record<string, number> = {
  // Web Push is optional; without VAPID keys the endpoint says so.
  'GET /api/notifications/vapid-key': 503,
};

const PARAMS: Record<string, string> = {
  entity: 'employees',
  category: 'documents',
  slug: 'e2e',
  filename: 'missing.pdf',
};
const BODY_PROBES: Record<string, Record<string, unknown>> = {
  // Validate the public application payload first; the intended boundary is
  // then the missing tenant integration secret (401).
  'POST /api/public/jobs/v1/applications': {
    jobId: 'e2e-missing-job', candidateName: 'E2E Applicant', candidateEmail: 'applicant@example.test',
  },
  // DELETE /subscribe requires the endpoint in its JSON body.
  'DELETE /api/notifications/subscribe': { endpoint: 'https://push.example.test/e2e-missing' },
};

function concrete(path: string): string {
  return path.replace(/:(\w+)/g, (_m, name) => PARAMS[name] ?? `e2e-missing-${name}`);
}

async function hit(route: RouteEntry, token: string | null, extra: Record<string, string> = {}) {
  const ctrl = AbortSignal.timeout(10_000);
  const body = BODY_PROBES[label(route)] ?? (route.method !== 'GET' && route.method !== 'DELETE' ? {} : undefined);
  try {
    return await request(route.method, concrete(route.path), body, { token, headers: extra, signal: ctrl.signal });
  } catch (err) {
    if (ctrl.aborted) return { status: 0, body: 'timeout', headers: new Headers(), text: '' };
    throw err;
  }
}

const label = (r: RouteEntry) => `${r.method} ${r.path}`;

let w: World;
beforeAll(async () => { w = await setupWorld('gates'); });

describe('endpoint catalog', () => {
  it('discovers the full API surface', () => {
    expect(ROUTES.length).toBeGreaterThan(600);
  });
  it('every route is gated, or explicitly public / machine / device', () => {
    const ungatedPublic = ROUTES.filter((r) => r.gate.kind === 'public').map(label).sort();
    // The deliberate public surface. Anything new here must be reviewed.
    expect(ungatedPublic).toEqual([
      'GET /api/public/jobs/v1',
      'GET /api/public/jobs/v1/listings',
      'GET /api/public/jobs/v1/listings/:id',
      'POST /api/auth/forgot-password',
      'POST /api/auth/login',
      'POST /api/auth/refresh',
      'POST /api/auth/reset-password',
    ]);
  });
});

const gated = ROUTES.filter((r) => r.gate.kind === 'permission' && !SKIP.has(label(r)));
const signedIn = ROUTES.filter((r) => r.gate.kind === 'signed-in' && !SKIP.has(label(r)));

describe('permission-gated endpoints', () => {
  for (const route of gated) {
    const perms = route.gate.kind === 'permission' ? route.gate.perms.join(route.gate.any ? ' | ' : ' + ') : '';
    describe(`${label(route)}  [${perms}]`, () => {
      it('401 without a token', async () => {
        expect((await hit(route, null)).status).toBe(401);
      });
      it('403 for a member with no permissions', async () => {
        const r = await hit(route, w.noperm.token);
        expect({ status: r.status, body: r.body }).toMatchObject({ status: 403 });
      });
      it('never 5xx for a Super Admin with junk input', async () => {
        const r = await hit(route, w.owner.token);
        expect(r.status, `${label(route)} → ${r.status} ${JSON.stringify(r.body)?.slice(0, 200)}`).toBeLessThan(500);
        expect(r.status).not.toBe(0);
      });
    });
  }
});

describe('signed-in endpoints (no module gate)', () => {
  for (const route of signedIn) {
    describe(label(route), () => {
      it('401 without a token', async () => {
        expect((await hit(route, null)).status).toBe(401);
      });
      it('never 5xx for a member with no permissions', async () => {
        const r = await hit(route, w.noperm.token);
        if (EXPECTED_UNAVAILABLE[label(route)] === r.status) return;
        expect(r.status, `${label(route)} → ${r.status} ${JSON.stringify(r.body)?.slice(0, 200)}`).toBeLessThan(500);
      });
    });
  }
});

describe('public, machine and device endpoints', () => {
  for (const route of ROUTES.filter((r) => r.gate.kind === 'public')) {
    it(`${label(route)} is reachable without a token and never 5xx`, async () => {
      const r = await hit(route, null);
      // Refresh legitimately answers 401 without a refresh cookie; every other
      // public route must not demand a login.
      if (route.path !== '/api/auth/refresh') expect(r.status).not.toBe(401);
      expect(r.status, `${label(route)} → ${r.status} ${JSON.stringify(r.body)?.slice(0, 200)}`).toBeLessThan(500);
    });
  }
  for (const route of ROUTES.filter((r) => r.gate.kind === 'apply-secret')) {
    it(`${label(route)} requires the job-board apply secret`, async () => {
      expect((await hit(route, null)).status).toBe(401);
    });
  }
  for (const route of ROUTES.filter((r) => r.gate.kind === 'machine')) {
    it(`${label(route)} refuses calls without X-Internal-Job-Secret`, async () => {
      expect([401, 403]).toContain((await hit(route, null)).status);
      expect([401, 403]).toContain((await hit(route, w.owner.token)).status);
    });
  }
  for (const route of ROUTES.filter((r) => r.gate.kind === 'device')) {
    it(`${label(route)} refuses an unknown device`, async () => {
      const r = await request(route.method, `${concrete(route.path)}?SN=E2E-UNKNOWN`, undefined, { token: null });
      // 429 = the device-auth limiter (Redis-backed, so it persists across runs) — also a refusal.
      expect([401, 403, 429]).toContain(r.status);
    });
  }
});

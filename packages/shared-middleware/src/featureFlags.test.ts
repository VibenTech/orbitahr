import { describe, it, expect } from 'bun:test';
import { requireActiveTenant } from './featureFlags';

function run(tenant: Record<string, unknown>) {
  const out: { status?: number; body?: any; next: boolean } = { next: false };
  const res: any = { status: (s: number) => { out.status = s; return res; }, json: (b: unknown) => { out.body = b; return res; } };
  requireActiveTenant({ tenant } as any, res, () => { out.next = true; });
  return out;
}

describe('requireActiveTenant', () => {
  it('explains a suspended workspace in the standard error shape', () => {
    const r = run({ isActive: false, trialEndsAt: null });
    expect(r.status).toBe(403);
    expect(r.body).toEqual({
      success: false,
      code: 'TENANT_SUSPENDED',
      message: 'Your workspace has been suspended. Please contact your administrator to reactivate it.',
    });
    expect(r.next).toBe(false);
  });
  it('explains an expired trial', () => {
    const r = run({ isActive: true, trialEndsAt: new Date(Date.now() - 1000) });
    expect(r.status).toBe(402);
    expect(r.body.code).toBe('TRIAL_EXPIRED');
    expect(r.body.message).toMatch(/trial period has expired/i);
  });
  it('ignores a leftover trial date once the company is on a paid plan', () => {
    const trialEndsAt = new Date(Date.now() - 1000);
    expect(run({ isActive: true, plan: 'FREE', trialEndsAt }).status).toBe(402);
    expect(run({ isActive: true, plan: 'STARTER', trialEndsAt }).next).toBe(true);
  });
  it('lets an active tenant through', () => {
    expect(run({ isActive: true, trialEndsAt: null }).next).toBe(true);
  });
});

/** Leave — docs/modules/leave.md */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, emailsTo, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
let annual: string;      // UPFRONT 10 days, approval required
let instant: string;     // no approval required
let strict: string;      // notice 30d, max 2/request, doc ≥ 2 days, concurrency 1
let interns: string;     // INTERN only

/** Monday `weeks` weeks from now (UTC) + `plus` days. */
function monday(weeks: number, plus = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7) + 7 * weeks + plus);
  return d.toISOString().slice(0, 10);
}

async function leaveType(code: string, name: string, policy: Record<string, unknown>): Promise<string> {
  const t = idOf(await w.hr.api.post('/api/leave-types', { code: `${code}${w.run}`.slice(0, 40), name: w.uniq(name), isPaid: true }));
  const p = await w.hr.api.post('/api/leave-policies', { leaveTypeId: t, name: w.uniq(`${name} policy`), scope: 'workspace', ...policy });
  expect(p.status, JSON.stringify(p.body)).toBeLessThan(300);
  return t;
}

/** The balance for the year `on` falls in: leave booked in December can land in January. */
async function balance(employeeId: string, leaveTypeId: string, on = monday(0)): Promise<{ remaining: number; used: number } | undefined> {
  const r = await w.hr.api.get('/api/employee-leave-balances', undefined, { query: { employeeId, year: on.slice(0, 4) } });
  const row = rowsOf(r).find((b) => b.leaveTypeId === leaveTypeId);
  return row && { remaining: Number(row.remaining), used: Number(row.used) };
}

const status = (r: any) => String(r.body?.data?.status ?? '').toLowerCase();

beforeAll(async () => {
  w = await setupWorld('leave');
  annual = await leaveType('AN', 'Annual', { accrualBasis: 'UPFRONT', maxBalance: 10 });
  instant = await leaveType('IN', 'Wellbeing', { accrualBasis: 'UPFRONT', maxBalance: 5, requiresApproval: false });
  strict = await leaveType('ST', 'Sabbatical', {
    accrualBasis: 'UPFRONT', maxBalance: 30, advanceNoticeDays: 30, maxDaysPerRequest: 2, documentRequiredAfterDays: 2, maxConcurrentOnLeave: 1,
  });
  interns = await leaveType('IT', 'Intern leave', { accrualBasis: 'UPFRONT', maxBalance: 5, appliesToAll: false, employmentTypes: ['INTERN'] });
});

describe('Two-stage approval and the balance ledger', () => {
  let reqId: string;
  it('an employee with a manager starts at PENDING_MANAGER; the manager is notified', async () => {
    const r = await w.employee.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(1), endDate: monday(1, 1), reason: 'Family trip' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    reqId = idOf(r);
    expect(status(r)).toBe('pending_manager');
    expect(Number(r.body.data.days)).toBe(2);
    const notes = await db.notification.findMany({ where: { userId: w.manager.userId } });
    expect(notes.length).toBeGreaterThan(0);
  });
  it('the balance is not touched while pending', async () => {
    const b = await balance(w.employee.employeeId, annual, monday(1));
    expect(b?.used ?? 0).toBe(0);
  });
  it('a peer (no team relation) cannot see or approve it', async () => {
    expect([403, 404]).toContain((await w.peer.api.get(`/api/leave/${reqId}`)).status);
    expect([403, 404]).toContain((await w.peer.api.patch(`/api/leave/${reqId}`, { status: 'approved' })).status);
  });
  it('the manager clears stage 1 → PENDING_HR', async () => {
    const r = await w.manager.api.patch(`/api/leave/${reqId}`, { status: 'approved' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(status(r)).toBe('pending_hr');
  });
  it('the manager cannot act again once it is with HR', async () => {
    const r = await w.manager.api.patch(`/api/leave/${reqId}`, { status: 'rejected' });
    expect([400, 403]).toContain(r.status);
    expect(r.body.message).toMatch(/only HR can act/);
  });
  it('HR approves → APPROVED, balance debited, employee emailed', async () => {
    const r = await w.hr.api.patch(`/api/leave/${reqId}`, { status: 'approved' });
    expect(status(r)).toBe('approved');
    expect((await balance(w.employee.employeeId, annual, monday(1)))?.used).toBe(2);
    expect((await emailsTo(w.employee.email)).length).toBeGreaterThan(0);
  });
  it('dates of an approved request are locked', async () => {
    const r = await w.employee.api.patch(`/api/leave/${reqId}`, { endDate: monday(1, 2) });
    expect([400, 403]).toContain(r.status);
  });
  it('cancelling the approved request refunds the days exactly once', async () => {
    expect((await w.employee.api.post(`/api/leave/${reqId}/cancel`)).status).toBeLessThan(300);
    expect((await balance(w.employee.employeeId, annual, monday(1)))?.used).toBe(0);
    await w.employee.api.post(`/api/leave/${reqId}/cancel`);
    expect((await balance(w.employee.employeeId, annual, monday(1)))?.used).toBe(0);
    const ledger = await db.leaveLedgerEntry.findMany({ where: { leaveRequestId: reqId } });
    expect(ledger.map((l) => l.entryType).sort()).toEqual(['CONSUMPTION', 'REVERSAL']);
  });
});

describe('Routing shortcuts', () => {
  it('HR can fast-track straight from PENDING_MANAGER to APPROVED', async () => {
    const id = idOf(await w.employee.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(2), endDate: monday(2) }));
    const r = await w.hr.api.patch(`/api/leave/${id}`, { status: 'approved' });
    expect(status(r)).toBe('approved');
  });
  it('an employee without a manager starts at PENDING_HR', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(2), endDate: monday(2) });
    expect(status(r)).toBe('pending_hr');
  });
  it('a manager and HR cannot decide their own request; another approver can', async () => {
    const mine = idOf(await w.manager.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(7), endDate: monday(7) }));
    expect((await w.manager.api.patch(`/api/leave/${mine}`, { status: 'approved' })).status).toBe(403);
    expect(status(await w.hr.api.patch(`/api/leave/${mine}`, { status: 'approved' }))).toBe('approved');

    const hrs = idOf(await w.hr.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(7), endDate: monday(7) }));
    const own = await w.hr.api.patch(`/api/leave/${hrs}`, { status: 'approved' });
    expect(own.status).toBe(403);
    expect(own.body.message).toMatch(/your own/);
    expect(status(await w.owner.api.patch(`/api/leave/${hrs}`, { status: 'approved' }))).toBe('approved');
  });
  it('lists show the entitlement before anything is approved', async () => {
    const untouched = await balance(w.noperm.employeeId, annual, new Date().toISOString());
    expect(untouched?.remaining).toBeGreaterThan(0);
    expect(untouched?.used).toBe(0);
    expect(await db.leaveBalance.count({ where: { employeeId: w.noperm.employeeId } })).toBe(0);
  });
  it('a policy that does not require approval approves and debits on submission', async () => {
    const r = await w.employee.api.post('/api/leave', { leaveTypeId: instant, startDate: monday(3), endDate: monday(3) });
    expect(status(r)).toBe('approved');
    expect((await balance(w.employee.employeeId, instant, monday(3)))?.used).toBe(1);
  });
  it('rejecting an approved request refunds it', async () => {
    const id = idOf(await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(4), endDate: monday(4) }));
    await w.hr.api.patch(`/api/leave/${id}`, { status: 'approved' });
    const before = (await balance(w.peer.employeeId, annual, monday(4)))!.used;
    await w.hr.api.patch(`/api/leave/${id}`, { status: 'rejected' });
    expect((await balance(w.peer.employeeId, annual, monday(4)))!.used).toBe(before - 1);
  });
});

describe('Calendar maths', () => {
  it('a Friday→Monday request costs 2 working days', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(5, -3), endDate: monday(5) });
    expect(Number(r.body.data.days)).toBe(2);
  });
  it('a weekend-only range is refused', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(6, -2), endDate: monday(6, -1) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/no working days/);
  });
  it('a public holiday is not charged', async () => {
    await w.hr.api.post('/api/public-holidays', { name: 'E2E Holiday', date: monday(7, 1) });
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(7), endDate: monday(7, 2) });
    expect(Number(r.body.data.days)).toBe(2);
  });
  it('a half day costs 0.5 and is only allowed on a single day', async () => {
    const one = await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(8), endDate: monday(8), halfDay: true });
    expect(Number(one.body.data.days)).toBe(0.5);
    const multi = await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(9), endDate: monday(9, 1), halfDay: true });
    expect(multi.status).toBe(400);
  });
  it('end before start is refused', async () => {
    expect((await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(9, 2), endDate: monday(9) })).status).toBe(400);
  });
  it('overlapping requests are refused', async () => {
    await w.manager.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(10), endDate: monday(10, 2) });
    const r = await w.manager.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(10, 1), endDate: monday(10, 1) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/already have leave booked/);
  });
});

describe('Policy rules', () => {
  it('advance notice', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: strict, startDate: monday(1), endDate: monday(1) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/in advance/);
  });
  it('per-request cap', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: strict, startDate: monday(15), endDate: monday(15, 2), documentUrl: 'tenants/e2e/documents/x.pdf' });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/at most 2 day/);
  });
  it('supporting document required from 2 days', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: strict, startDate: monday(16), endDate: monday(16, 1) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/supporting document/);
  });
  it('concurrency cap across employees', async () => {
    const first = await w.peer.api.post('/api/leave', { leaveTypeId: strict, startDate: monday(11), endDate: monday(11) });
    expect(first.status, JSON.stringify(first.body)).toBeLessThan(300);
    const second = await w.manager.api.post('/api/leave', { leaveTypeId: strict, startDate: monday(11), endDate: monday(11) });
    expect(second.status).toBe(400);
    expect(second.body.message).toMatch(/capped at 1/);
  });
  it('employment-type eligibility', async () => {
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: interns, startDate: monday(17), endDate: monday(17) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/not available to full time/);
  });
  it('waiting period measured at the leave start date', async () => {
    const t = await leaveType('WP', 'After probation', { accrualBasis: 'UPFRONT', maxBalance: 5, waitingPeriodMonths: 600 });
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: t, startDate: monday(18), endDate: monday(18) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/becomes available after 600/);
  });
  it('an inactive leave type cannot be requested', async () => {
    const t = await leaveType('OFF', 'Retired type', { accrualBasis: 'UPFRONT', maxBalance: 5 });
    await w.hr.api.patch(`/api/leave-types/${t}`, { isActive: false });
    const r = await w.peer.api.post('/api/leave', { leaveTypeId: t, startDate: monday(19), endDate: monday(19) });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/not currently available/);
  });
  it('insufficient balance fails at final approval', async () => {
    const t = await leaveType('TINY', 'Tiny', { accrualBasis: 'UPFRONT', maxBalance: 1 });
    const id = idOf(await w.peer.api.post('/api/leave', { leaveTypeId: t, startDate: monday(12), endDate: monday(12, 1) }));
    const r = await w.hr.api.patch(`/api/leave/${id}`, { status: 'approved' });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/Insufficient leave balance/);
  });
});

describe('Self-service limits, balances and isolation', () => {
  it('a People Manager can request their own leave (they are an employee too)', async () => {
    const r = await w.manager.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(20), endDate: monday(20) });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  });
  it('an employee can cancel their own pending request', async () => {
    const id = idOf(await w.employee.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(21), endDate: monday(21) }));
    const r = await w.employee.api.post(`/api/leave/${id}/cancel`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  });
  it('an employee cannot cancel someone else\'s request', async () => {
    const id = idOf(await w.peer.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(22), endDate: monday(22) }));
    expect([403, 404]).toContain((await w.employee.api.post(`/api/leave/${id}/cancel`)).status);
  });
  it('an employee cannot file leave for someone else', async () => {
    const r = await w.employee.api.post('/api/leave', { employeeId: w.peer.employeeId, leaveTypeId: annual, startDate: monday(13), endDate: monday(13) });
    expect(r.status).toBe(403);
  });
  it('an employee lists only their own requests', async () => {
    const rows = rowsOf(await w.employee.api.get('/api/leave'));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.employeeId === w.employee.employeeId)).toBe(true);
  });
  it('an employee cannot approve their own request', async () => {
    const id = idOf(await w.employee.api.post('/api/leave', { leaveTypeId: annual, startDate: monday(14), endDate: monday(14) }));
    expect((await w.employee.api.patch(`/api/leave/${id}`, { status: 'approved' })).status).toBe(403);
  });
  it('HR adjusts a balance; used cannot exceed allocated + carry-over', async () => {
    const r = await w.hr.api.post('/api/employee-leave-balances', { employeeId: w.manager.employeeId, leaveTypeId: annual, allocated: 3, used: 5 });
    expect(r.status).toBe(400);
    const ok = await w.hr.api.post('/api/employee-leave-balances', { employeeId: w.manager.employeeId, leaveTypeId: annual, allocated: 12, carryOver: 2 });
    expect(ok.status, JSON.stringify(ok.body)).toBeLessThan(300);
  });
  it('another workspace sees none of it', async () => {
    const mine = rowsOf(await w.hr.api.get('/api/leave'));
    const theirs = rowsOf(await w.outsider.api.get('/api/leave'));
    expect(mine.length).toBeGreaterThan(0);
    expect(theirs.some((r) => mine.some((m) => m.id === r.id))).toBe(false);
    expect([403, 404]).toContain((await w.outsider.api.patch(`/api/leave/${mine[0].id}`, { status: 'approved' })).status);
  });
});

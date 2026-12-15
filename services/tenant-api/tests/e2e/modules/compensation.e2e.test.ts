/**
 * Compensation — docs/modules/payroll.md, expense.md, overtime.md,
 * leave-encashment.md, benefits.md
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { setupWorld, db, emailsTo, day, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
let savedExpenseDecision: { key: string; value: string; category: string; isSensitive: boolean } | null = null;
beforeAll(async () => {
  w = await setupWorld('comp');
  savedExpenseDecision = await db.setting.findUnique({
    where: { key: 'email.expense_decision' },
    select: { key: true, value: true, category: true, isSensitive: true },
  });
  await db.setting.upsert({
    where: { key: 'email.expense_decision' },
    update: { value: 'true', category: 'email_notifications', isSensitive: false },
    create: { key: 'email.expense_decision', value: 'true', category: 'email_notifications', isSensitive: false },
  });
});
afterAll(async () => {
  if (savedExpenseDecision) {
    await db.setting.upsert({ where: { key: savedExpenseDecision.key }, update: savedExpenseDecision, create: savedExpenseDecision });
  } else {
    await db.setting.deleteMany({ where: { key: 'email.expense_decision' } });
  }
});

// ─────────────────────────────────────────────────────────────── Payroll ──
describe('Payroll — calculation, lifecycle and payslip access', () => {
  let runId: string;
  let structureId: string;
  let currencyId: string;

  beforeAll(async () => {
    const usd = await db.currency.findFirst({ where: { code: 'USD' } }) ?? await db.currency.create({ data: { code: 'USD', name: 'US Dollar', symbol: '$' } as any });
    currencyId = usd.id;
    const basic = await db.payrollComponent.findFirst({ where: { code: 'basic' } })
      ?? await db.payrollComponent.create({ data: { code: 'basic', name: 'Basic', type: 'EARNING', calcType: 'FIXED' } as any });

    const scheme = idOf(await w.hr.api.post('/api/tax-schemes', { name: w.uniq('Income tax') }));
    const b = await w.hr.api.put(`/api/tax-schemes/${scheme}/brackets`, {
      brackets: [{ lowerBound: 0, upperBound: 12000, ratePercent: 0 }, { lowerBound: 12000, ratePercent: 10 }],
    });
    expect(b.status, JSON.stringify(b.body)).toBeLessThan(300);

    const comp = async (body: Record<string, unknown>) => {
      const r = await w.owner.api.post('/api/payroll-components', { ...body, code: `${body.code}${w.run}` });
      expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
      return idOf(r);
    };
    const hra = await comp({ code: 'hra', name: 'HRA', type: 'EARNING', calcType: 'PERCENT_OF_BASE', defaultPercent: 40 });
    const bonus = await comp({ code: 'bonus', name: 'Bonus', type: 'EARNING', calcType: 'FORMULA', formula: 'base * 0.1' });
    const tax = await comp({ code: 'tax', name: 'Income tax', type: 'TAX', calcType: 'PROGRESSIVE', taxSchemeId: scheme });
    const pension = await comp({ code: 'pension', name: 'Pension', type: 'EMPLOYER_CONTRIBUTION', calcType: 'FIXED', defaultAmount: 50 });

    structureId = idOf(await w.hr.api.post('/api/salary-structures', { name: w.uniq('Standard') }));
    const s = await w.hr.api.put(`/api/salary-structures/${structureId}/components`, {
      components: [
        { componentId: basic.id, sortOrder: 1 },
        { componentId: hra, sortOrder: 2 },
        { componentId: bonus, sortOrder: 3 },
        { componentId: tax, sortOrder: 4 },
        { componentId: pension, sortOrder: 5 },
      ],
    });
    expect(s.status, JSON.stringify(s.body)).toBeLessThan(300);

    for (const p of [w.employee, w.peer]) {
      const r = await w.hr.api.post('/api/employee-compensation', {
        employeeId: p.employeeId, baseSalary: 3000, payFrequency: 'MONTHLY', currencyId, structureId, effectiveFrom: '2026-01-01',
      });
      expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    }
  });

  it('compensation: only one open record per employee; base salary must be positive', async () => {
    expect((await w.hr.api.post('/api/employee-compensation', { employeeId: w.manager.employeeId, baseSalary: 0 })).status).toBe(400);
    const open = await db.employeeCompensation.count({ where: { employeeId: w.employee.employeeId, effectiveTo: null } });
    expect(open).toBe(1);
  });

  it('creates a DRAFT run', async () => {
    const r = await w.hr.api.post('/api/payroll', { period: '2026-10', type: 'MONTHLY' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    runId = idOf(r);
    expect(String(r.body.data.status).toLowerCase()).toBe('draft');
  });

  it('refuses a status jump that skips generation', async () => {
    expect((await w.hr.api.post(`/api/payroll/${runId}/approve`)).status).toBe(400);
  });

  it('generates payslips only for employees with compensation, and computes them exactly', async () => {
    const r = await w.hr.api.post(`/api/payroll/${runId}/generate`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const run = (await w.hr.api.get(`/api/payroll/${runId}`)).body.data;
    expect(String(run.status).toLowerCase()).toBe('processing');
    expect(run.items.map((i: any) => i.employeeId).sort()).toEqual([w.employee.employeeId, w.peer.employeeId].sort());
    const slip = run.items.find((i: any) => i.employeeId === w.employee.employeeId);
    expect(slip.grossPay).toBeCloseTo(4500, 2);           // basic 3000 + HRA 1200 + bonus 300
    expect(slip.netPay).toBeCloseTo(4300, 2);             // − income tax 200 (2,400/yr ÷ 12)
    const pension = slip.components.find((c: any) => c.componentType === 'EMPLOYER_CONTRIBUTION');
    expect(pension.amount).toBeCloseTo(50, 2);            // employer cost, not deducted
  });

  it('an employee cannot see their payslip while the run is still processing', async () => {
    const run = (await w.hr.api.get(`/api/payroll/${runId}`)).body.data;
    const itemId = run.items.find((i: any) => i.employeeId === w.employee.employeeId).id;
    expect((await w.employee.api.get(`/api/payroll/items/${itemId}/payslip`)).status).toBe(404);
    expect((await w.employee.api.get(`/api/payroll/${runId}`)).status).toBe(404);
    expect(rowsOf(await w.employee.api.get('/api/payroll')).some((r) => r.id === runId)).toBe(false);
  });

  it('approves; the employee then sees only their own payslip (and its PDF)', async () => {
    expect((await w.hr.api.post(`/api/payroll/${runId}/approve`)).status).toBeLessThan(300);
    const run = (await w.hr.api.get(`/api/payroll/${runId}`)).body.data;
    const mine = run.items.find((i: any) => i.employeeId === w.employee.employeeId).id;
    const theirs = run.items.find((i: any) => i.employeeId === w.peer.employeeId).id;
    const slip = await w.employee.api.get(`/api/payroll/items/${mine}/payslip`);
    expect(slip.status).toBe(200);
    expect(slip.body.data.netPay).toBeCloseTo(4300, 2);
    const pdf = await w.employee.api.get(`/api/payroll/items/${mine}/payslip.pdf`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toMatch(/pdf/);
    expect((await w.employee.api.get(`/api/payroll/items/${theirs}/payslip`)).status).toBe(404);

    // The manager reads the report's slip and PDF, without the bank account.
    expect(slip.body.data).toHaveProperty('bankAccount');
    const asManager = await w.manager.api.get(`/api/payroll/items/${mine}/payslip`);
    expect(asManager.body.data.netPay).toBeCloseTo(4300, 2);
    expect(asManager.body.data).not.toHaveProperty('bankAccount');
    expect((await w.manager.api.get(`/api/payroll/items/${mine}/payslip.pdf`)).status).toBe(200);
  });

  it('a draft run can be corrected; once payslips exist it must be reopened first', async () => {
    const id = idOf(await w.hr.api.post('/api/payroll', { period: 'Typo 2027' }));
    const edited = await w.hr.api.patch(`/api/payroll/${id}`, { period: '2027-05', type: 'OFF_CYCLE', runDate: '2027-05-31' });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);
    expect(edited.body.data).toMatchObject({ period: '2027-05', status: 'draft' });
    expect((await w.hr.api.patch(`/api/payroll/${id}`, { period: ' ' })).status).toBe(400);
    expect((await w.hr.api.patch(`/api/payroll/${id}`, { runDate: 'soon' })).status).toBe(400);
    expect((await w.manager.api.patch(`/api/payroll/${id}`, { period: 'x' })).status).toBe(403);
    await w.hr.api.post(`/api/payroll/${id}/generate`);
    expect((await w.hr.api.patch(`/api/payroll/${id}`, { period: '2027-06' })).status).toBe(400);
  });
  it('pay components and structures refuse negative amounts and impossible percentages', async () => {
    const head = { code: `neg${w.run}`, name: 'Loan', type: 'DEDUCTION' };
    expect((await w.hr.api.post('/api/payroll-components', { ...head, defaultAmount: -50 })).status).toBe(400);
    expect((await w.hr.api.post('/api/payroll-components', { ...head, calcType: 'PERCENT_OF_BASE', defaultPercent: 140 })).status).toBe(400);
    const made = await w.hr.api.post('/api/payroll-components', { ...head, defaultAmount: 50 });
    expect(made.status, JSON.stringify(made.body)).toBeLessThan(300);
    const componentId = idOf(made);
    expect((await w.hr.api.patch(`/api/payroll-components/${componentId}`, { defaultAmount: -1 })).status).toBe(400);
    const structureId = idOf(await w.hr.api.post('/api/salary-structures', { name: `Neg ${w.run}` }));
    expect((await w.hr.api.put(`/api/salary-structures/${structureId}/components`, { components: [{ componentId, amount: -10 }] })).status).toBe(400);
    expect((await w.hr.api.put(`/api/salary-structures/${structureId}/components`, { components: [{ componentId, amount: 10 }] })).status).toBe(200);
  });
  it('exports CSV (payroll:export)', async () => {
    const r = await w.hr.api.get(`/api/payroll/${runId}/export`);
    expect(r.status).toBe(200);
    expect(r.text.split('\n').length).toBeGreaterThanOrEqual(3);
    expect((await w.employee.api.get(`/api/payroll/${runId}/export`)).status).toBe(403);
  });

  it('marks paid; a paid run is final', async () => {
    expect((await w.hr.api.post(`/api/payroll/${runId}/mark-paid`)).status).toBeLessThan(300);
    expect((await w.hr.api.post(`/api/payroll/${runId}/reopen`)).status).toBe(400);
    expect((await w.owner.api.del(`/api/payroll/${runId}`)).status).toBe(400);
  });

  it('reopen sends a processing run back to draft, and regenerating replaces its payslips', async () => {
    const id = idOf(await w.hr.api.post('/api/payroll', { period: '2026-11' }));
    await w.hr.api.post(`/api/payroll/${id}/generate`);
    expect((await w.hr.api.post(`/api/payroll/${id}/reopen`)).status).toBeLessThan(300);
    expect((await w.hr.api.post(`/api/payroll/${id}/generate`)).status).toBeLessThan(300);
    expect(await db.payrollItem.count({ where: { payrollRunId: id } })).toBe(2);
    await w.hr.api.post(`/api/payroll/${id}/reopen`);
    expect((await w.owner.api.del(`/api/payroll/${id}`)).status).toBeLessThan(300);
  });

  it('a salary revision reaches the next run', async () => {
    const r = await w.hr.api.post('/api/salary-revisions', { employeeId: w.employee.employeeId, salary: 4000, effectiveDate: '2026-11-15', reason: 'Promotion' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    // Compensation is resolved as of the run date, so the December run is dated in December.
    const id = idOf(await w.hr.api.post('/api/payroll', { period: '2026-12', runDate: '2026-12-31' }));
    await w.hr.api.post(`/api/payroll/${id}/generate`);
    const run = (await w.hr.api.get(`/api/payroll/${id}`)).body.data;
    const slip = run.items.find((i: any) => i.employeeId === w.employee.employeeId);
    expect(slip.grossPay).toBeCloseTo(4000 + 1600 + 400, 2);
    expect((await w.hr.api.post('/api/salary-revisions', { employeeId: w.employee.employeeId, salary: 4100, effectiveDate: '2026-01-01' })).status).toBe(400);
  });

  it('pay changes follow the same reach as the rest of payroll', async () => {
    const mine = rowsOf(await w.employee.api.get('/api/salary-revisions'));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((r) => r.employeeId === w.employee.employeeId)).toBe(true);
    expect((await w.employee.api.get(`/api/salary-revisions?employeeId=${w.manager.employeeId}`)).status).toBe(403);
    expect((await w.employee.api.post('/api/salary-revisions', { employeeId: w.employee.employeeId, salary: 9000 })).status).toBe(403);
  });

  it('nobody sets their own pay, and an edit cannot take it to zero or below', async () => {
    const own = w.hr.employeeId;
    for (const r of [
      await w.hr.api.post('/api/employee-compensation', { employeeId: own, baseSalary: 9000 }),
      await w.hr.api.post('/api/salary-revisions', { employeeId: own, salary: 9000 }),
      await w.hr.api.patch(`/api/employees/${own}`, { salary: 108000 }),
    ]) {
      expect(r.status, JSON.stringify(r.body)).toBe(403);
      expect(r.body.message).toBe('You cannot change your own pay');
    }
    const open = (await db.employeeCompensation.findFirst({ where: { employeeId: w.employee.employeeId!, effectiveTo: null } }))!;
    for (const baseSalary of [0, -5]) {
      expect((await w.hr.api.patch(`/api/employee-compensation/${open.id}`, { baseSalary })).status).toBe(400);
    }
    const bad = await w.hr.api.patch(`/api/employee-compensation/${open.id}`, { overrides: [{ componentId: 'x', amount: -1 }] });
    expect(bad.status).toBe(400);
  });

  it('refuses to generate a mixed-currency run', async () => {
    const eur = await db.currency.findFirst({ where: { code: 'EUR' } }) ?? await db.currency.create({ data: { code: 'EUR', name: 'Euro', symbol: '€' } as any });
    await w.hr.api.post('/api/employee-compensation', { employeeId: w.manager.employeeId, baseSalary: 2000, currencyId: eur.id, structureId });
    const id = idOf(await w.hr.api.post('/api/payroll', { period: '2027-01' }));
    const r = await w.hr.api.post(`/api/payroll/${id}/generate`);
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/more than one currency/);
  });

  it('another workspace cannot read or act on the run', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/payroll/${runId}`)).status);
    expect(rowsOf(await w.outsider.api.get('/api/payroll')).some((r) => r.id === runId)).toBe(false);
  });
});

// ────────────────────────────────────────────────────────────── Expenses ──
describe('Expenses — claim, decide, reimburse', () => {
  let categoryId: string;
  let claim: string;
  beforeAll(async () => {
    categoryId = idOf(await w.owner.api.post('/api/expenses/categories', { code: `T${w.run}`.slice(0, 30), name: w.uniq('Travel') }));
  });
  const file = (p = w.employee, body: Record<string, unknown> = {}) =>
    p.api.post('/api/expenses', { categoryId, amount: 120.5, date: day(-2), merchant: 'Rail Co', ...body });

  it('an employee files a claim for themselves → PENDING', async () => {
    const r = await file();
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    claim = idOf(r);
    expect(String(r.body.data.status).toLowerCase()).toBe('pending');
  });
  it('rejects a zero amount, a missing category and filing for someone else', async () => {
    expect((await file(w.employee, { amount: 0 })).status).toBe(400);
    expect((await w.employee.api.post('/api/expenses', { amount: 10, date: day(0) })).status).toBe(400);
    expect((await file(w.employee, { employeeId: w.peer.employeeId })).status).toBe(403);
  });
  it('the claimant can change their own pending claim, but not move it to someone else', async () => {
    const r = await w.employee.api.patch(`/api/expenses/${claim}`, { description: 'Return ticket' });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect((await w.employee.api.patch(`/api/expenses/${claim}`, { employeeId: w.peer.employeeId })).status).toBe(400);
    expect((await w.employee.api.patch(`/api/expenses/${claim}`, { amount: 'lots' })).status).toBe(400);
  });
  it('nobody else edits or deletes a claim without rights over its owner; HR cannot set the status', async () => {
    expect((await w.peer.api.patch(`/api/expenses/${claim}`, { amount: 1 })).status).toBe(404);
    expect((await w.peer.api.del(`/api/expenses/${claim}`)).status).toBe(404);
    expect((await w.hr.api.patch(`/api/expenses/${claim}`, { amount: 120.5, status: 'APPROVED' })).status).toBe(400);
    expect((await w.hr.api.patch(`/api/expenses/${claim}`, { amount: 121 })).status).toBe(200);
  });
  it('the claimant can withdraw a pending claim, not a decided one', async () => {
    const spare = idOf(await file());
    expect((await w.employee.api.del(`/api/expenses/${spare}`)).status).toBe(200);
    expect((await db.expense.findUnique({ where: { id: spare } }))?.deletedAt).not.toBeNull();
    const decided = idOf(await file());
    expect((await w.hr.api.post(`/api/expenses/${decided}/approve`)).status).toBeLessThan(300);
    expect((await w.employee.api.patch(`/api/expenses/${decided}`, { amount: 1 })).status).toBe(400);
    expect((await w.employee.api.del(`/api/expenses/${decided}`)).status).toBe(400);
  });
  it('the employee cannot approve their own claim', async () => {
    expect([403, 404]).toContain((await w.employee.api.post(`/api/expenses/${claim}/approve`)).status);
  });
  it('a manager cannot approve a claim outside their team', async () => {
    const peerClaim = idOf(await file(w.peer));
    expect((await w.manager.api.post(`/api/expenses/${peerClaim}/approve`)).status).toBe(404);
  });
  it('a manager cannot approve their own claim', async () => {
    const own = idOf(await file(w.manager));
    expect((await w.manager.api.post(`/api/expenses/${own}/approve`)).status).toBe(403);
  });
  it('the manager approves the team claim; the employee is emailed', async () => {
    const r = await w.manager.api.post(`/api/expenses/${claim}/approve`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect((await emailsTo(w.employee.email)).length).toBeGreaterThan(0);
  });
  it('an approved claim can no longer be edited', async () => {
    expect((await w.hr.api.patch(`/api/expenses/${claim}`, { amount: 999 })).status).toBe(400);
  });
  it('HR reimburses; REIMBURSED is final', async () => {
    expect((await w.hr.api.post(`/api/expenses/${claim}/reimburse`)).status).toBeLessThan(300);
    expect((await w.hr.api.post(`/api/expenses/${claim}/reject`)).status).toBe(400);
    await Bun.sleep(200); // notifications are sent after the response
    const notices = await db.notification.findMany({ where: { userId: w.employee.userId, title: { startsWith: 'Expense claim' } }, select: { title: true } });
    expect(notices.map((n) => n.title)).toContain('Expense claim reimbursed');
  });
  it('cannot reimburse a claim that was never approved', async () => {
    const id = idOf(await file(w.peer));
    expect((await w.hr.api.post(`/api/expenses/${id}/reimburse`)).status).toBe(400);
  });
  it('analytics and row scope', async () => {
    expect((await w.hr.api.get('/api/expenses/analytics')).status).toBe(200);
    const mine = rowsOf(await w.employee.api.get('/api/expenses'));
    expect(mine.every((e) => e.employeeId === w.employee.employeeId)).toBe(true);
  });
  it('another workspace cannot decide the claim', async () => {
    const id = idOf(await file(w.peer));
    expect([403, 404]).toContain((await w.outsider.api.post(`/api/expenses/${id}/approve`)).status);
  });
});

// ────────────────────────────────────────────────────────────── Overtime ──
describe('Overtime', () => {
  let ot: string;
  it('an employee logs overtime; amount = hours × hourly rate (from compensation) × multiplier', async () => {
    // employee earns 3,000/month (payroll block) → 36,000/yr ÷ 2,080 h = 17.31/h
    // (a later revision may have raised it, so read the open record back)
    const comp = await db.employeeCompensation.findFirst({ where: { employeeId: w.employee.employeeId, effectiveTo: null }, orderBy: { effectiveFrom: 'desc' } });
    const hourly = Math.round(((comp!.baseSalary / 100) * 12 / 2080) * 100) / 100;
    const r = await w.employee.api.post('/api/overtime', { date: day(-1), hours: 2, rate: '1.5x', hourlyRate: 9999, reason: 'Release night' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    ot = idOf(r);
    expect(r.body.data.amount).toBe(Math.round(2 * hourly * 1.5));   // client-supplied hourlyRate is ignored
  });
  it('an employee with no compensation falls back to the default rate', async () => {
    const r = await w.noperm.api.post('/api/overtime', { date: day(-1), hours: 1 });
    expect(r.status).toBe(403); // no overtime grant at all
    // HR may set the rate for someone else; their own follows the date (the rate they send is ignored).
    const other = await w.hr.api.post('/api/overtime', { employeeId: w.noperm.employeeId, date: day(-1), hours: 2, rate: 1 });
    expect(other.body.data.amount, JSON.stringify(other.body)).toBe(50);
    const own = await w.hr.api.post('/api/overtime', { employeeId: w.hr.employeeId, date: day(-1), hours: 2, rate: 1 });
    expect(own.body.data.rateMultiplier).toBeGreaterThan(1);
  });
  it('rejects zero hours', async () => {
    expect((await w.employee.api.post('/api/overtime', { date: day(-1), hours: 0 })).status).toBe(400);
  });
  it('the manager approves their report\'s overtime; a peer cannot', async () => {
    expect([403, 404]).toContain((await w.peer.api.patch(`/api/overtime/${ot}`, { status: 'approved' })).status);
    const r = await w.manager.api.patch(`/api/overtime/${ot}`, { status: 'approved' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(String(r.body.data.status).toLowerCase()).toBe('approved');
  });
  it('tells the manager a request is waiting, and the employee how it was decided', async () => {
    const titles = async (who: typeof w.hr, title: string) => {
      for (let i = 0; i < 20; i++) {
        const n = await db.notification.count({ where: { userId: who.userId, title } });
        if (n > 0) return n;
        await Bun.sleep(50);
      }
      return 0;
    };
    expect(await titles(w.manager, 'Overtime pending your approval')).toBeGreaterThan(0);
    expect(await titles(w.employee, 'Overtime approved')).toBe(1);
  });
  it('shows the amount in the currency the employee is paid in', async () => {
    const currency = await db.currency.upsert({
      where: { code: 'XTS' },
      create: { code: 'XTS', name: 'Test currency', symbol: 'T$' },
      update: {},
    });
    const open = { employeeId: w.employee.employeeId, effectiveTo: null };
    const before = await db.employeeCompensation.findFirstOrThrow({ where: open });
    await db.employeeCompensation.update({ where: { id: before.id }, data: { currencyId: currency.id } });
    try {
      const row = rowsOf(await w.employee.api.get('/api/overtime')).find((r: any) => r.id === ot);
      expect(row.currencySymbol).toBe('T$');

      // The dashboard's salary total keeps currencies apart too.
      const summary = await w.hr.api.get('/api/dashboard/summary');
      const totals = summary.body.data.compensation.monthlyTotals as { currencySymbol: string | null; amount: number }[];
      expect(totals.find((t) => t.currencySymbol === 'T$')?.amount).toBe(before.baseSalary / 100);

      // Analytics averages pay per currency instead of blending them (annual, 12 monthly periods).
      const analytics = await w.hr.api.get('/api/analytics/summary');
      expect(analytics.status, JSON.stringify(analytics.body)).toBe(200);
      const averages = analytics.body.data.compensation.avgCompensationByDepartment as { currencyCode: string; avgCompensation: number }[];
      expect(averages.filter((a) => a.currencyCode === 'XTS').map((a) => a.avgCompensation)).toEqual([(before.baseSalary * 12) / 100]);
      expect(averages.some((a) => a.currencyCode !== 'XTS')).toBe(true);
      const csv = await w.hr.api.get('/api/analytics/export');
      expect(csv.status).toBe(200);
      expect(String(csv.text ?? csv.body)).toContain('Avg Compensation (XTS)');
    } finally {
      await db.employeeCompensation.update({ where: { id: before.id }, data: { currencyId: before.currencyId } });
    }
  });
  it('the policy endpoint answers', async () => {
    expect((await w.hr.api.get('/api/overtime/policy')).status).toBe(200);
  });
});

// ────────────────────────────────────────────────────── Leave encashment ──
describe('Leave encashment', () => {
  let encashable: string;
  let plain: string;
  beforeAll(async () => {
    encashable = idOf(await w.hr.api.post('/api/leave-types', { code: `EN${w.run}`.slice(0, 40), name: w.uniq('Encashable annual'), isEncashable: true }));
    plain = idOf(await w.hr.api.post('/api/leave-types', { code: `NE${w.run}`.slice(0, 40), name: w.uniq('Not encashable') }));
    for (const t of [encashable, plain]) {
      await w.hr.api.post('/api/leave-policies', { leaveTypeId: t, name: w.uniq(`p${t}`), scope: 'workspace', accrualBasis: 'UPFRONT', maxBalance: 10 });
      await w.hr.api.post('/api/employee-leave-balances', { employeeId: w.employee.employeeId, leaveTypeId: t, allocated: 10 });
    }
    await db.employee.updateMany({ where: { id: { in: [w.employee.employeeId, w.hr.employeeId] } }, data: { salary: 5_200_000 } });
  });
  /** One day's pay in major units: the open compensation record, else the salary, over a Mon–Fri year. */
  const expectedDailyRate = async (employeeId: string) => {
    const comp = await db.employeeCompensation.findFirst({ where: { employeeId, effectiveTo: null } });
    const perYear: Record<string, number> = { MONTHLY: 12, SEMI_MONTHLY: 24, BIWEEKLY: 26, WEEKLY: 52 };
    const annual = comp ? comp.baseSalary * perYear[comp.payFrequency]! : (await db.employee.findUnique({ where: { id: employeeId } }))!.salary!;
    return Math.round(annual / 260) / 100;
  };
  it('works the rate out from salary and ignores a rate sent by the requester', async () => {
    const r = await w.employee.api.post('/api/leave-encashment', { leaveTypeId: encashable, days: 1, ratePerDay: 999999 });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const rate = await expectedDailyRate(w.employee.employeeId);
    expect(rate).toBeGreaterThan(0);
    expect(r.body.data.ratePerDay).toBe(rate);
    expect(r.body.data.amount).toBe(rate);
    expect((await w.employee.api.post(`/api/leave-encashment/${idOf(r)}/cancel`)).status).toBeLessThan(300);
  });
  it('refuses when no salary is on file', async () => {
    await w.hr.api.post('/api/employee-leave-balances', { employeeId: w.peer.employeeId, leaveTypeId: encashable, allocated: 10 });
    const before = await db.employee.findUnique({ where: { id: w.peer.employeeId }, select: { salary: true } });
    const open = await db.employeeCompensation.findMany({ where: { employeeId: w.peer.employeeId, effectiveTo: null }, select: { id: true } });
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { salary: null } });
    await db.employeeCompensation.updateMany({ where: { id: { in: open.map((c) => c.id) } }, data: { effectiveTo: new Date('2020-01-01') } });
    try {
      const r = await w.peer.api.post('/api/leave-encashment', { leaveTypeId: encashable, days: 1 });
      expect(r.status).toBe(400);
      expect(r.body.message).toMatch(/No salary is on file/);
    } finally {
      await db.employee.update({ where: { id: w.peer.employeeId }, data: { salary: before?.salary ?? null } });
      await db.employeeCompensation.updateMany({ where: { id: { in: open.map((c) => c.id) } }, data: { effectiveTo: null } });
    }
  });
  it('refuses a non-encashable type', async () => {
    const r = await w.employee.api.post('/api/leave-encashment', { leaveTypeId: plain, days: 1, ratePerDay: 100 });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/not eligible for encashment/);
  });
  it('counts pending requests against the balance', async () => {
    expect((await w.employee.api.post('/api/leave-encashment', { leaveTypeId: encashable, days: 6, ratePerDay: 100 })).status).toBeLessThan(300);
    const r = await w.employee.api.post('/api/leave-encashment', { leaveTypeId: encashable, days: 6, ratePerDay: 100 });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/pending approval/);
  });
  it('approval posts an ENCASHMENT ledger entry and reduces the balance', async () => {
    const pending = rowsOf(await w.hr.api.get('/api/leave-encashment', undefined, { query: { employeeId: w.employee.employeeId } }))
      .find((r) => String(r.status).toLowerCase() === 'pending');
    const r = await w.hr.api.post(`/api/leave-encashment/${pending.id}/approve`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const entry = await db.leaveLedgerEntry.findFirst({ where: { encashmentId: pending.id } as any });
    expect(entry?.entryType).toBe('ENCASHMENT');
    const bal = await db.leaveBalance.findFirst({ where: { employeeId: w.employee.employeeId, leaveTypeId: encashable } });
    expect(Number(bal!.used)).toBe(6);
  });
  it('HR can correct a pending request; the payout follows, and a decided one is closed', async () => {
    const id = idOf(await w.hr.api.post('/api/leave-encashment', { employeeId: w.employee.employeeId, leaveTypeId: encashable, days: 1 }));
    const before = rowsOf(await w.hr.api.get('/api/leave-encashment')).find((r) => r.id === id)!;
    const edited = await w.hr.api.patch(`/api/leave-encashment/${id}`, { days: 2 });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);
    expect(edited.body.data).toMatchObject({ days: 2, status: 'pending' });
    expect(Number(edited.body.data.amount)).toBeCloseTo(Number(before.amount) * 2, 1);
    expect((await w.hr.api.patch(`/api/leave-encashment/${id}`, { days: 500 })).status).toBe(400);
    expect((await w.employee.api.patch(`/api/leave-encashment/${id}`, { days: 1 })).status).toBe(403);
    expect((await w.manager.api.patch(`/api/leave-encashment/${id}`, { days: 1 })).status).toBe(403);
    await w.hr.api.post(`/api/leave-encashment/${id}/reject`);
    expect((await w.hr.api.patch(`/api/leave-encashment/${id}`, { days: 1 })).status).toBe(400);
  });
  it('HR cannot decide their own request, nor a manager one outside their team', async () => {
    await w.hr.api.post('/api/employee-leave-balances', { employeeId: w.hr.employeeId, leaveTypeId: encashable, allocated: 10 });
    const id = idOf(await w.hr.api.post('/api/leave-encashment', { leaveTypeId: encashable, days: 1, ratePerDay: 100 }));
    expect((await w.hr.api.post(`/api/leave-encashment/${id}/approve`)).status).toBe(403);
    expect((await w.hr.api.patch(`/api/leave-encashment/${id}`, { status: 'approved' })).status).toBe(403);
    expect((await w.hr.api.post('/api/leave-encashment/bulk', { ids: [id], action: 'approve' })).status).toBe(403);
    expect((await w.manager.api.post(`/api/leave-encashment/${id}/approve`)).status).toBe(404);
    expect((await w.owner.api.post(`/api/leave-encashment/${id}/approve`)).status).toBeLessThan(300);
  });
  it('the requester can cancel their own pending request, nobody else\'s', async () => {
    const id = idOf(await w.employee.api.post('/api/leave-encashment', { leaveTypeId: encashable, days: 1, ratePerDay: 100 }));
    expect([403, 404]).toContain((await w.peer.api.post(`/api/leave-encashment/${id}/cancel`)).status);
    expect((await db.leaveEncashment.findUnique({ where: { id } }))?.deletedAt).toBeNull();
    expect((await w.employee.api.post(`/api/leave-encashment/${id}/cancel`)).status).toBeLessThan(300);
  });
  it('an employee cannot request for someone else', async () => {
    expect((await w.employee.api.post('/api/leave-encashment', { employeeId: w.peer.employeeId, leaveTypeId: encashable, days: 1, ratePerDay: 100 })).status).toBe(403);
  });
});

// ────────────────────────────────────────────────────────────── Benefits ──
describe('Benefits enrolment', () => {
  let plan: string;
  let enrolment: string;
  beforeAll(async () => {
    plan = idOf(await w.hr.api.post('/api/benefits', { name: w.uniq('Dental'), type: 'DENTAL', premium: 40 }));
  });
  it('an employee enrols themselves', async () => {
    const r = await w.employee.api.post('/api/benefit-enrollments', { benefitPlanId: plan, effectiveDate: day(1), dependents: 1 });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    enrolment = idOf(r);
  });
  it('but cannot enrol someone else', async () => {
    expect((await w.employee.api.post('/api/benefit-enrollments', { benefitPlanId: plan, employeeId: w.peer.employeeId, effectiveDate: day(1) })).status).toBe(403);
  });
  it('cost analytics include the active enrolment', async () => {
    await w.hr.api.patch(`/api/benefit-enrollments/${enrolment}`, { status: 'ACTIVE' });
    const r = await w.hr.api.get('/api/benefits/analytics/cost');
    expect(r.status).toBe(200);
  });
  it('the employee can cancel only their own enrolment', async () => {
    expect([403, 404]).toContain((await w.peer.api.patch(`/api/benefit-enrollments/${enrolment}`, { status: 'CANCELLED' })).status);
    expect((await w.employee.api.patch(`/api/benefit-enrollments/${enrolment}`, { status: 'CANCELLED' })).status).toBeLessThan(300);
  });
  it('an inactive plan cannot be joined', async () => {
    await w.hr.api.patch(`/api/benefits/${plan}`, { isActive: false });
    const r = await w.peer.api.post('/api/benefit-enrollments', { benefitPlanId: plan, effectiveDate: day(1) });
    expect([400, 404]).toContain(r.status);
    expect(r.body.message).toMatch(/inactive/);
  });
});

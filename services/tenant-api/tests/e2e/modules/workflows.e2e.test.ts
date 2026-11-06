/** High-risk business transitions — leave, expenses, and benefit enrollment. */
import { beforeAll, describe, expect, it } from 'bun:test';
import { db, day, setupWorld, type World } from '../harness';
import { data } from '../harness';

let w: World;
let leaveTypeId: string;
let expenseCategoryId: string;
let benefitPlanId: string;

beforeAll(async () => {
  w = await setupWorld('workflow');
  leaveTypeId = (await db.leaveType.create({
    data: { code: `WF${w.run}`.slice(0, 40), name: w.uniq('Personal Leave'), isPaid: false },
    select: { id: true },
  })).id;
  expenseCategoryId = (await db.expenseCategory.create({
    data: { code: `WF${w.run}`.slice(0, 40), name: w.uniq('Travel') },
    select: { id: true },
  })).id;
});

describe('Leave request approval stages', () => {
  it('validates the request, routes manager then HR approval, and blocks a peer', async () => {
    expect((await w.employee.api.post('/api/leave', {})).status).toBe(400);
    const created = await w.employee.api.post('/api/leave', {
      leaveTypeId, startDate: day(10), endDate: day(11), reason: 'Family event',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const leave = data<any>(created);
    expect(leave.status).toBe('pending_manager');

    expect((await w.peer.api.patch(`/api/leave/${leave.id}`, { status: 'approved' })).status).toBe(403);
    const managerReview = await w.manager.api.patch(`/api/leave/${leave.id}`, { status: 'approved' });
    expect(managerReview.status, JSON.stringify(managerReview.body)).toBe(200);
    expect(data<any>(managerReview).status).toBe('pending_hr');

    const hrReview = await w.hr.api.patch(`/api/leave/${leave.id}`, { status: 'approved' });
    expect(hrReview.status, JSON.stringify(hrReview.body)).toBe(200);
    expect(data<any>(hrReview).status).toBe('approved');
    const repeatedApproval = await w.hr.api.patch(`/api/leave/${leave.id}`, { status: 'approved' });
    expect(repeatedApproval.status).toBe(200);
    expect(data<any>(repeatedApproval).status).toBe('approved');
  });
});

describe('Expense review and reimbursement', () => {
  it('rejects invalid amounts and only advances through the dedicated transitions', async () => {
    expect((await w.employee.api.post('/api/expenses', { categoryId: expenseCategoryId, amount: -1 })).status).toBe(400);
    const created = await w.employee.api.post('/api/expenses', {
      categoryId: expenseCategoryId, amount: 42.75, date: day(0), merchant: 'Transit', description: 'Client visit',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const expense = data<any>(created);
    expect(expense.status).toBe('pending');
    expect((await w.owner.api.patch(`/api/expenses/${expense.id}`, { amount: 50, status: 'APPROVED' })).status).toBe(400);

    const approved = await w.owner.api.post(`/api/expenses/${expense.id}/approve`, {});
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);
    expect(data<any>(approved).status).toBe('approved');
    const reimbursed = await w.owner.api.post(`/api/expenses/${expense.id}/reimburse`, {});
    expect(reimbursed.status, JSON.stringify(reimbursed.body)).toBe(200);
    expect(data<any>(reimbursed).status).toBe('reimbursed');
    expect((await w.owner.api.post(`/api/expenses/${expense.id}/approve`, {})).status).toBe(400);
  });
});

describe('Benefit enrollment', () => {
  it('enrolls an employee, prevents a foreign-workspace plan, and cancels the enrollment', async () => {
    const planResponse = await w.owner.api.post('/api/benefits', {
      name: w.uniq('Medical plan'), type: 'health', premium: 125, coverage: 25000,
    });
    expect(planResponse.status, JSON.stringify(planResponse.body)).toBe(201);
    benefitPlanId = data<any>(planResponse).id;

    const foreignPlan = await w.outsider.api.post('/api/benefit-enrollments', { benefitPlanId, dependents: 1 });
    expect([400, 403, 404]).toContain(foreignPlan.status);

    expect((await w.employee.api.post('/api/benefit-enrollments', { benefitPlanId })).status).toBe(403);
    const enrolled = await w.owner.api.post('/api/benefit-enrollments', {
      benefitPlanId, employeeId: w.employee.employeeId, dependents: 2, effectiveDate: day(0),
    });
    expect(enrolled.status, JSON.stringify(enrolled.body)).toBe(201);
    const enrollment = data<any>(enrolled);
    expect(enrollment).toMatchObject({ employeeId: w.employee.employeeId, benefitPlanId, status: 'active', dependents: 2 });
    expect((await w.owner.api.patch(`/api/benefit-enrollments/${enrollment.id}`, { status: 'ACTIVE' })).status).toBe(400);

    const cancelled = await w.owner.api.patch(`/api/benefit-enrollments/${enrollment.id}`, { status: 'CANCELLED' });
    expect(cancelled.status, JSON.stringify(cancelled.body)).toBe(200);
    expect(data<any>(cancelled).status).toBe('cancelled');
  });
});

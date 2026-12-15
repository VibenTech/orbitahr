/**
 * CRUD contract for every plain (non-workflow) resource — master data and the
 * simple records behind each module. Workflow-heavy modules (leave, payroll,
 * expenses, onboarding…) have their own suites.
 */
import { beforeAll, describe, expect, it } from 'bun:test';
import { setupWorld, db, day, type World } from '../harness';
import { crudContract } from '../crud';

let w: World;
const W = () => w;
let leaveTypeId: string;
let cycleId: string;
let jobId: string;

beforeAll(async () => {
  w = await setupWorld('res');
  leaveTypeId = (await db.leaveType.create({ data: { code: `LT${w.run}`.slice(0, 40), name: w.uniq('Annual') } })).id;
  cycleId = (await db.performanceCycle.create({
    data: { workspaceId: w.wsA, name: w.uniq('H1'), startDate: new Date(day(-30)), endDate: new Date(day(60)) },
  })).id;
  jobId = (await db.job.create({ data: { workspaceId: w.wsA, title: w.uniq('Engineer') } as any })).id;
});

describe('Settings & master data', () => {
  crudContract(W, {
    name: 'Department', base: '/api/departments',
    create: (w) => ({ name: w.uniq('Finance') }),
    update: (w) => ({ name: w.uniq('Finance & Ops') }), updatedField: ['name', (w) => w.uniq('Finance & Ops')],
    bulk: 'archive',
  });
  crudContract(W, {
    name: 'Position', base: '/api/positions', tenantWide: true,
    create: (w) => ({ name: w.uniq('Analyst'), description: 'E2E' }),
    update: () => ({ description: 'Updated' }),
  });
  crudContract(W, {
    name: 'Currency', base: '/api/currencies', tenantWide: true,
    create: (w) => ({ code: `X${w.run.slice(-2).toUpperCase()}`.slice(0, 3), name: w.uniq('Test Dollar'), symbol: '¤' }),
    update: () => ({ symbol: '$' }),
  });
  crudContract(W, {
    name: 'Public holiday', base: '/api/public-holidays',
    create: () => ({ name: 'Founders Day', date: day(40), type: 'COMPANY' }),
    update: () => ({ name: 'Founders Day (observed)' }),
  });
  crudContract(W, {
    name: 'Leave type', base: '/api/leave-types', tenantWide: true,
    create: (w) => ({ code: `E${w.run}`.slice(0, 40), name: w.uniq('Study leave'), isPaid: true }),
    update: () => ({ isEncashable: true }),
  });
  crudContract(W, {
    name: 'Leave policy', base: '/api/leave-policies', tenantWide: true,
    create: (w) => ({ leaveTypeId, name: w.uniq('Annual policy'), scope: 'workspace', accrualBasis: 'UPFRONT', maxBalance: 20 }),
    update: () => ({ advanceNoticeDays: 3 }),
  });
  crudContract(W, {
    name: 'Expense category', base: '/api/expenses/categories', tenantWide: true,
    create: (w) => ({ code: `C${w.run}`.slice(0, 30), name: w.uniq('Travel') }),
    update: (w) => ({ name: w.uniq('Travel & lodging') }),
  });
  crudContract(W, {
    name: 'Payroll component', base: '/api/payroll-components', tenantWide: true,
    create: (w) => ({ code: `pc${w.run}`, name: w.uniq('Transport'), type: 'EARNING', calcType: 'FIXED', defaultAmount: 100 }),
    update: () => ({ defaultAmount: 150 }),
  });
  crudContract(W, {
    name: 'Tax scheme', base: '/api/tax-schemes',
    create: (w) => ({ name: w.uniq('Income tax') }),
    update: (w) => ({ name: w.uniq('Income tax 2027') }),
  });
  crudContract(W, {
    name: 'Salary structure', base: '/api/salary-structures',
    create: (w) => ({ name: w.uniq('Standard') }),
    update: () => ({ description: 'Default structure' }),
  });
});

describe('Time', () => {
  crudContract(W, {
    name: 'Shift', base: '/api/schedules',
    create: (w) => ({ name: w.uniq('Morning'), startTime: '08:00', endTime: '16:00' }),
    update: () => ({ endTime: '16:30' }),
  });
  crudContract(W, {
    name: 'Shift template', base: '/api/shift-templates',
    create: (w) => ({ name: w.uniq('Rotating'), slots: [{ name: w.uniq('Night'), start: '22:00', end: '06:00' }] }),
    update: () => ({ description: 'Three-shift rotation' }),
  });
  crudContract(W, {
    name: 'Roster', base: '/api/rosters',
    create: (w) => ({ name: w.uniq('Support team') }),
    update: () => ({ isActive: false }),
  });
  crudContract(W, {
    name: 'Biometric device', base: '/api/biometric',
    create: (w) => ({ name: 'Front door', serialNumber: `SN-${w.run}`, commKey: 'secret-key' }),
    update: () => ({ status: 'MAINTENANCE' }),
  });
});

describe('Compensation & benefits', () => {
  crudContract(W, {
    name: 'Benefit plan', base: '/api/benefits',
    create: (w) => ({ name: w.uniq('Health Gold'), type: 'HEALTH', premium: 250, coverage: 100000 }),
    update: () => ({ premium: 275 }),
  });
  crudContract(W, {
    name: 'Perk', base: '/api/perks',
    create: (w) => ({ name: w.uniq('Gym'), value: '$50/mo' }),
    update: () => ({ value: '$60/mo' }),
  });
});

describe('Talent', () => {
  crudContract(W, {
    name: 'Performance cycle', base: '/api/performance-cycles',
    create: (w) => ({ name: w.uniq('Q3'), type: 'QUARTERLY', startDate: day(1), endDate: day(90) }),
    update: () => ({ status: 'ACTIVE' }),
  });
  crudContract(W, {
    name: 'Performance template', base: '/api/performance-templates',
    create: (w) => ({ name: w.uniq('Manager review'), type: 'MANAGER', questions: [] }),
    update: () => ({ description: 'Quarterly' }),
  });
  crudContract(W, {
    name: 'Objective (OKR)', base: '/api/performance-objectives',
    create: (w) => ({ ownerId: w.employee.employeeId, cycleId, title: 'Ship v2', keyResults: [{ title: 'Beta users', targetValue: 100, currentValue: 25 }] }),
    update: () => ({ status: 'AT_RISK' }),
  });
  crudContract(W, {
    name: 'Pulse survey', base: '/api/pulse-surveys',
    create: (w) => ({ name: w.uniq('Monthly pulse'), deadline: day(14), audience: 'All' }),
    update: () => ({ status: 'ACTIVE' }),
  });
  crudContract(W, {
    name: 'Workforce scenario', base: '/api/workforce',
    create: (w) => ({ name: w.uniq('Grow engineering'), type: 'GROWTH', targetHc: 20, budget: 1000000 }),
    update: () => ({ notes: 'H2 plan' }),
  });
  crudContract(W, {
    name: 'Succession plan (key role)', base: '/api/succession',
    create: () => ({ role: 'CTO', riskLevel: 'HIGH' }),
    update: () => ({ riskLevel: 'MEDIUM' }),
    softDelete: true,
  });
  crudContract(W, {
    name: 'Disciplinary policy', base: '/api/disciplinary-policies',
    create: (w) => ({ name: w.uniq('Code of conduct'), steps: ['Verbal', 'Written', 'Final'] }),
    update: () => ({ version: '2' }),
  });
  crudContract(W, {
    name: 'Award', base: '/api/awards',
    create: (w) => ({ name: w.uniq('Star of the month'), description: 'Monthly recognition' }),
    update: () => ({ description: 'Updated' }),
  });
  crudContract(W, {
    name: 'Reward item', base: '/api/rewards/items',
    create: (w) => ({ name: w.uniq('Coffee voucher'), pointsCost: 100 }),
    update: () => ({ pointsCost: 120 }),
  });
  crudContract(W, {
    name: 'Wellness programme', base: '/api/wellness',
    create: (w) => ({ name: w.uniq('Step challenge'), type: 'fitness', startDate: day(0), durationWeeks: 4 }),
    update: () => ({ status: 'PAUSED' }),
  });
});

describe('Hiring', () => {
  crudContract(W, {
    name: 'Job', base: '/api/jobs',
    create: (w) => ({ title: w.uniq('Backend Engineer'), openings: 2, salaryMin: 50000, salaryMax: 90000 }),
    update: (w) => ({ title: w.uniq('Senior Backend Engineer') }),
  });
  crudContract(W, {
    name: 'Job template', base: '/api/job-templates',
    create: (w) => ({ title: w.uniq('Designer') }),
    update: () => ({ location: 'Remote' }),
  });
  crudContract(W, {
    name: 'Candidate (job application)', base: '/api/job-applications',
    create: () => ({ jobId, candidateName: 'Ada Lovelace', candidateEmail: 'ada@example.com' }),
    update: () => ({ stage: 'SCREENING' }),
  });
  crudContract(W, {
    name: 'Interview', base: '/api/interviews',
    create: () => ({ candidateName: 'Ada Lovelace', role: 'Backend Engineer', scheduledAt: `${day(3)}T10:00:00.000Z`, type: 'TECHNICAL' }),
    update: () => ({ status: 'COMPLETED', rating: 4, recommendation: 'HIRE' }),
  });
  crudContract(W, {
    name: 'Interview panel', base: '/api/interviews/panels',
    create: (w) => ({ name: w.uniq('Backend panel'), stage: 'Technical' }),
    update: () => ({ rubric: 'Depth, clarity' }),
  });
  crudContract(W, {
    name: 'Interview template', base: '/api/interviews/templates',
    create: (w) => ({ name: w.uniq('System design'), type: 'SYSTEM_DESIGN' }),
    update: () => ({ stages: 3 }),
  });
});

describe('Work', () => {
  crudContract(W, {
    name: 'Space', base: '/api/spaces',
    create: (w) => ({ name: w.uniq('Product') }),
    update: () => ({ color: '#123456' }),
  });
  crudContract(W, {
    name: 'Announcement', base: '/api/announcements',
    create: (w) => ({ title: w.uniq('All hands'), body: 'Friday 4pm', status: 'DRAFT' }),
    update: () => ({ pinToTop: true }),
  });
});

describe('Resources & compliance', () => {
  crudContract(W, {
    name: 'Document folder', base: '/api/document-folders',
    create: (w) => ({ name: w.uniq('Policies') }),
    update: (w) => ({ name: w.uniq('HR Policies') }),
  });
  crudContract(W, {
    name: 'Document template', base: '/api/document-templates',
    create: (w) => ({ name: w.uniq('Offer letter'), category: 'HR', body: 'Dear {{firstName}} {{lastName}}' }),
    update: () => ({ isActive: false }),
  });
  it('folders and letter templates are company-wide: an employee cannot create them', async () => {
    const w = await W();
    expect((await w.employee.api.post('/api/document-folders', { name: w.uniq('Mine') })).status).toBe(403);
    expect((await w.employee.api.post('/api/document-templates', { name: w.uniq('Mine'), body: 'Hi' })).status).toBe(403);
  });
  for (const [name, base, create] of [
    ['Compliance policy', '/api/compliance', (w: World) => ({ name: w.uniq('Data protection'), category: 'Privacy' })],
    ['Compliance document', '/api/compliance-documents', (w: World) => ({ name: w.uniq('ISO certificate') })],
    ['Compliance training', '/api/compliance-trainings', (w: World) => ({ name: w.uniq('Security awareness') })],
    ['Employee certification', '/api/employee-certifications', (w: World) => ({ employeeName: 'Employee E2E', name: w.uniq('AWS SAA') })],
    ['Audit finding', '/api/audit-findings', (w: World) => ({ title: w.uniq('Missing MFA') })],
    ['Compliance report', '/api/compliance-reports', (w: World) => ({ title: w.uniq('Q3 report') })],
  ] as const) {
    crudContract(W, { name, base, create, update: () => ({ notes: 'reviewed' }) });
  }
});

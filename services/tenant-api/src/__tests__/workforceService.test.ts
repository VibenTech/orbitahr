import { describe, expect, it } from 'bun:test';
import { workforceService } from '../services/workforceService';

describe('WorkforceService performance and correctness', () => {
  const workspaceId = 'ws-test-123';

  const mockEmployees = [
    {
      id: 'emp-1',
      departmentId: 'dept-eng',
      status: 'ACTIVE',
      startDate: new Date('2023-01-01'),
      endDate: null,
      salary: 10000000, // 100k in cents
    },
    {
      id: 'emp-2',
      departmentId: 'dept-eng',
      status: 'ACTIVE',
      startDate: new Date('2023-06-01'),
      endDate: null,
      salary: 12000000, // 120k in cents
    },
    {
      id: 'emp-3',
      departmentId: 'dept-hr',
      status: 'ACTIVE',
      startDate: new Date('2022-01-01'),
      endDate: null,
      salary: 8000000, // 80k in cents
    },
    {
      id: 'emp-4',
      departmentId: 'dept-hr',
      status: 'TERMINATED',
      startDate: new Date('2022-01-01'),
      endDate: new Date('2023-10-01'),
      salary: 7500000,
    },
  ];

  const mockDepartments = [
    { id: 'dept-eng', name: 'Engineering' },
    { id: 'dept-hr', name: 'Human Resources' },
    { id: 'dept-sales', name: 'Sales' },
  ];

  const mockOpenJobs = [
    { departmentId: 'dept-eng', openings: 3 },
    { departmentId: 'dept-sales', openings: 5 },
  ];

  const mockScenarios = [
    { targetHeadcount: 15 },
    { targetHeadcount: 20 },
  ];

  const createMockDb = () => {
    return {
      employee: {
        findMany: async () => mockEmployees,
      },
      department: {
        findMany: async () => mockDepartments,
      },
      job: {
        findMany: async () => mockOpenJobs,
      },
      workforceScenario: {
        findMany: async () => mockScenarios,
      },
    } as any;
  };

  it('getOverview computes workforce summary correctly', async () => {
    const db = createMockDb();
    const overview = await workforceService.getOverview(workspaceId, db);

    expect(overview.currentHeadcount).toBe(3);
    expect(overview.plannedHc).toBe(20);
    expect(overview.openReqs.total).toBe(8);
    expect(overview.openReqs.topDepartment).toEqual({ name: 'Sales', count: 5 });
    expect(overview.departmentBreakdown).toEqual([
      { id: 'dept-eng', name: 'Engineering', value: 2 },
      { id: 'dept-hr', name: 'Human Resources', value: 1 },
    ]);
    expect(overview.planAtAGlance.totalCompBudget).toBe(300000); // (100k + 120k + 80k)
    expect(overview.planAtAGlance.costPerHc).toBe(100000); // 300k / 3
  });

  it('getHeadcount computes headcount per department correctly', async () => {
    const db = createMockDb();
    const headcount = await workforceService.getHeadcount(workspaceId, db);

    const eng = headcount.find((h) => h.id === 'dept-eng');
    expect(eng).toBeDefined();
    expect(eng?.current).toBe(2);
    expect(eng?.open).toBe(3);
    expect(eng?.planned).toBe(5);

    const sales = headcount.find((h) => h.id === 'dept-sales');
    expect(sales).toBeDefined();
    expect(sales?.current).toBe(0);
    expect(sales?.open).toBe(5);
    expect(sales?.planned).toBe(5);
  });

  it('getCapacity returns team capacity matrix', async () => {
    const db = createMockDb();
    const capacity = await workforceService.getCapacity(workspaceId, db);

    expect(capacity.weeks.length).toBe(8);
    expect(capacity.teams.length).toBeGreaterThan(0);
    const engTeam = capacity.teams.find((t) => t.id === 'dept-eng');
    expect(engTeam).toBeDefined();
    expect(engTeam?.cells.length).toBe(8);
  });

  it('getForecast predicts future headcount', async () => {
    const db = createMockDb();
    const forecast = await workforceService.getForecast(workspaceId, db);

    expect(forecast.series.length).toBe(12);
    expect(forecast.summary.startHc).toBe(3);
  });

  it('getBudget computes budget breakdown including benefits', async () => {
    const db = createMockDb();
    const budget = await workforceService.getBudget(workspaceId, db);

    expect(budget.rows.length).toBeGreaterThan(0);
    const engRow = budget.rows.find((r) => r.id === 'dept-eng');
    expect(engRow).toBeDefined();
    expect(engRow?.headcount).toBe(5); // 2 active + 3 open
    expect(engRow?.totalSalary).toBe(550000); // 220k active + 3*110k open
    expect(engRow?.benefits).toBe(137500); // 25% load
    expect(engRow?.total).toBe(687500);
  });
});

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import employeeController from '../controllers/employeeController';
import payrollController from '../controllers/payrollController';
import * as disciplinaryController from '../controllers/disciplinaryController';
import benefitController from '../controllers/benefitController';
import * as assetController from '../controllers/assetController';
import { FIELD_POLICY_REGISTRY } from '../utils/fieldPolicyMaps';
import { expandFieldRule, filterFields, type FieldRule } from '../utils/fieldAccess';
import type { Request, Response } from 'express';

describe('E2E Field Enforcement Integration Test', () => {
  let db: PrismaClient;
  let workspaceId: string;
  let employeeId: string;
  let userId: string;
  let roleId: string;
  let assignmentId: string;
  let departmentId: string;
  let payrollRunId: string;
  let payrollItemId: string;
  let componentId: string;
  let disciplinaryCaseId: string;
  let benefitPlanId: string;
  let assetCategoryId: string;
  let assetId: string;

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev'
        }
      }
    });

    // Create a workspace
    const ws = await db.workspace.create({
      data: {
        name: 'Field E2E WS',
        slug: 'field-e2e-ws-' + Date.now(),
      }
    });
    workspaceId = ws.id;

    // Create a department
    const dept = await db.department.create({
      data: {
        workspaceId,
        name: 'Test Dept',
      }
    });
    departmentId = dept.id;

    // Create a user login
    const user = await db.user.create({
      data: {
        email: 'test-e2e-user-' + Date.now() + '@example.com',
        name: 'Test E2E User',
        passwordHash: 'dummy-hash',
        status: 'ACTIVE',
      }
    });
    userId = user.id;

    // Create a custom role with restricted field permissions for employees
    const role = await db.role.create({
      data: {
        name: 'Employee Restricted Test Role-' + Date.now(),
        isSystem: false,
        permissions: {
          create: [
            {
              module: 'employee',
              action: 'VIEW',
              scope: 'ALL',
              fieldMode: 'INCLUDE',
              fieldList: ['name', 'email']
            },
            {
              module: 'employee',
              action: 'EDIT',
              scope: 'ALL',
              fieldMode: 'INCLUDE',
              fieldList: ['name', 'email']
            }
          ]
        }
      }
    });
    roleId = role.id;

    // Create Role Assignment
    const assignment = await db.roleAssignment.create({
      data: {
        userId,
        roleId,
        workspaceId,
      }
    });
    assignmentId = assignment.id;

    // Create an employee in the workspace
    const emp = await db.employee.create({
      data: {
        workspaceId,
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@example.com',
        phone: '1234567890',
        departmentId,
        jobTitle: 'Software Engineer',
        location: 'New York',
        startDate: new Date(),
        salary: 10000000, // $100k in cents
        address: '123 E2E Lane',
      }
    });
    employeeId = emp.id;

    // Create a payroll component
    const comp = await db.payrollComponent.create({
      data: {
        code: 'BASIC_E2E_' + Date.now(),
        name: 'Basic Salary E2E',
        type: 'EARNING',
      }
    });
    componentId = comp.id;

    // Create a payroll run
    const run = await db.payrollRun.create({
      data: {
        workspaceId,
        period: '2026-07',
        type: 'MONTHLY',
        status: 'DRAFT',
        runDate: new Date(),
        employeeCount: 1,
        grossTotal: 100000,
        netTotal: 80000,
        deductionsTotal: 20000,
      }
    });
    payrollRunId = run.id;

    // Create a payroll item
    const item = await db.payrollItem.create({
      data: {
        payrollRunId,
        employeeId,
        grossPay: 100000,
        deductionsTotal: 20000,
        netPay: 80000,
        bankAccount: '123-456-7890',
      }
    });
    payrollItemId = item.id;

    // Create a payroll item component amount
    await db.payrollItemComponent.create({
      data: {
        payrollItemId,
        componentId,
        amount: 100000,
      }
    });

    // Create a disciplinary case
    const disc = await db.disciplinaryCase.create({
      data: {
        workspaceId,
        caseId: 'DISC-2026-001-' + Date.now(),
        employeeId,
        type: 'WRITTEN_WARNING',
        severity: 'MEDIUM',
        status: 'ACTIVE',
        reportedDate: new Date(),
      }
    });
    disciplinaryCaseId = disc.id;

    // Create a benefit plan
    const plan = await db.benefitPlan.create({
      data: {
        workspaceId,
        name: 'Platinum Health Care-' + Date.now(),
        type: 'MEDICAL',
        provider: 'Aetna',
        tier: 'platinum',
        premium: 50000,
        coverage: 1000000,
      }
    });
    benefitPlanId = plan.id;

    // Create an asset category + asset (real column names — the asset service's
    // list/get read path has a pre-existing bug, so asset read enforcement is
    // exercised at the enforcement-logic level, asset write through the controller).
    const cat = await (db as any).assetCategory.create({
      data: { name: 'Laptops E2E', code: 'LAP_E2E_' + Date.now() },
    });
    assetCategoryId = cat.id;
    const asset = await (db as any).asset.create({
      data: {
        workspaceId,
        tag: 'AST-E2E-' + Date.now(),
        name: 'MacBook Pro E2E',
        categoryId: assetCategoryId,
        serial: 'SN-E2E-123',
        value: 250000,
        purchaseCost: 300000,
        vendor: 'Apple',
        condition: 'GOOD',
        location: 'HQ',
      },
    });
    assetId = asset.id;
  });

  afterAll(async () => {
    // Delete in reverse order of foreign keys
    if (assetId) {
      await (db as any).asset.delete({ where: { id: assetId } }).catch(() => null);
    }
    if (assetCategoryId) {
      await (db as any).assetCategory.delete({ where: { id: assetCategoryId } }).catch(() => null);
    }
    if (disciplinaryCaseId) {
      await db.disciplinaryCase.delete({ where: { id: disciplinaryCaseId } }).catch(() => null);
    }
    if (benefitPlanId) {
      await db.benefitPlan.delete({ where: { id: benefitPlanId } }).catch(() => null);
    }
    if (payrollItemId) {
      await db.payrollItemComponent.deleteMany({ where: { payrollItemId } }).catch(() => null);
      await db.payrollItem.delete({ where: { id: payrollItemId } }).catch(() => null);
    }
    if (componentId) {
      await db.payrollComponent.delete({ where: { id: componentId } }).catch(() => null);
    }
    if (payrollRunId) {
      await db.payrollRun.delete({ where: { id: payrollRunId } }).catch(() => null);
    }
    if (employeeId) {
      await db.employee.delete({ where: { id: employeeId } }).catch(() => null);
    }
    if (assignmentId) {
      await db.roleAssignment.delete({ where: { id: assignmentId } }).catch(() => null);
    }
    if (roleId) {
      await db.role.delete({ where: { id: roleId } }).catch(() => null);
    }
    if (userId) {
      await db.user.delete({ where: { id: userId } }).catch(() => null);
    }
    if (departmentId) {
      await db.department.delete({ where: { id: departmentId } }).catch(() => null);
    }
    if (workspaceId) {
      await db.workspace.delete({ where: { id: workspaceId } }).catch(() => null);
    }
    await db.$disconnect();
  });

  // ─── Employee Module Tests ───
  it('restricts the Employee module list/detail responses to only include name, email, and always-visible fields', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'employee',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['name', 'email'] }
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await employeeController.list(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData.success).toBe(true);
    expect(resJsonData.data).toBeArray();
    
    const alice = resJsonData.data.find((e: any) => e.id === employeeId);
    expect(alice).toBeDefined();
    expect(alice.firstName).toBe('Alice');
    expect(alice.lastName).toBe('Smith');
    expect(alice.email).toBe('alice@example.com');
    expect(alice.salary).toBeUndefined();
    expect(alice.address).toBeUndefined();
  });

  it('blocks attempts to edit Employee fields not permitted in write rule (returns 403)', async () => {
    const req = {
      db,
      params: { id: employeeId },
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'employee',
            action: 'edit',
            scope: 'all',
            fields: { mode: 'include', list: ['name', 'email'] }
          }
        ]
      },
      body: {
        salary: 12000000
      }
    } as unknown as Request;

    let statusCalledWith: number = 200;
    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        statusCalledWith = code;
        return res;
      }
    } as unknown as Response;

    await employeeController.update(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: salary');
  });

  // ─── Payroll Module Tests ───
  it('restricts Payroll module list/detail responses and strips nested component amounts when base_salary/net_pay is restricted', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'payroll',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['period', 'status'] } // restricted net_pay, base_salary, deductions, bank_account
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await payrollController.list(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData.success).toBe(true);
    expect(resJsonData.data).toBeArray();

    const payrollRun = resJsonData.data.find((p: any) => p.id === payrollRunId);
    expect(payrollRun).toBeDefined();
    expect(payrollRun.period).toBe('2026-07');
    expect(payrollRun.status.toLowerCase()).toBe('draft');
    expect(payrollRun.netTotal).toBeUndefined();
    expect(payrollRun.grossTotal).toBeUndefined();
    
    // Check that nested item's bankAccount and grossPay/netPay are stripped
    expect(payrollRun.items).toBeArray();
    const item = payrollRun.items[0];
    expect(item).toBeDefined();
    expect(item.grossPay).toBeUndefined();
    expect(item.netPay).toBeUndefined();
    expect(item.bankAccount).toBeUndefined();
    
    // Check that component amount is stripped
    expect(item.components).toBeArray();
    const component = item.components[0];
    expect(component).toBeDefined();
    expect(component.amount).toBeUndefined();
  });

  it('keeps component amounts and bankAccount in Payroll when base_salary, net_pay, and bank_account are permitted', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'payroll',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['period', 'status', 'base_salary', 'net_pay', 'bank_account'] }
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await payrollController.list(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData.success).toBe(true);
    expect(resJsonData.data).toBeArray();

    const payrollRun = resJsonData.data.find((p: any) => p.id === payrollRunId);
    expect(payrollRun).toBeDefined();
    expect(payrollRun.grossTotal).toBe(1000);
    expect(payrollRun.netTotal).toBe(800);
    
    const item = payrollRun.items[0];
    expect(item).toBeDefined();
    expect(item.grossPay).toBe(1000);
    expect(item.netPay).toBe(800);
    expect(item.bankAccount).toBe('123-456-7890');
    
    // Amount should be visible!
    expect(item.components[0].amount).toBe(1000);
  });

  it('keeps earning component amounts even when net_pay is restricted, if base_salary is permitted', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'payroll',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['period', 'status', 'base_salary'] }
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await payrollController.list(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData.success).toBe(true);
    expect(resJsonData.data).toBeArray();

    const payrollRun = resJsonData.data.find((p: any) => p.id === payrollRunId);
    expect(payrollRun).toBeDefined();
    expect(payrollRun.grossTotal).toBe(1000);
    expect(payrollRun.netTotal).toBeUndefined();

    const item = payrollRun.items[0];
    expect(item).toBeDefined();
    expect(item.grossPay).toBe(1000);
    expect(item.netPay).toBeUndefined();

    // Earning component amount should still be visible because base_salary is permitted!
    expect(item.components[0].amount).toBe(1000);
  });

  it('blocks attempts to edit Payroll fields not permitted in write rule (returns 403)', async () => {
    const req = {
      db,
      params: { id: payrollRunId },
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'payroll',
            action: 'edit',
            scope: 'all',
            fields: { mode: 'include', list: ['period', 'status'] }
          }
        ]
      },
      body: {
        netTotal: 90000
      }
    } as unknown as Request;

    let statusCalledWith: number = 200;
    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        statusCalledWith = code;
        return res;
      }
    } as unknown as Response;

    await payrollController.update(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: netTotal');
  });

  // ─── Disciplinary Module Tests ───
  it('restricts Disciplinary module list/detail responses to only include case_id, status, and always-visible fields', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'disciplinary',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['case_id', 'status', 'employee'] }
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await disciplinaryController.listActions(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData).toBeArray();

    const caseItem = resJsonData.find((c: any) => c.id === disciplinaryCaseId);
    expect(caseItem).toBeDefined();
    expect(caseItem.caseId).toBeDefined();
    expect(caseItem.status).toBe('ACTIVE');
    expect(caseItem.employeeId).toBe(employeeId);
    expect(caseItem.employee).toBeDefined();
    expect(caseItem.employee.firstName).toBe('Alice');
    expect(caseItem.type).toBeUndefined();
    expect(caseItem.severity).toBeUndefined();
  });

  it('removes employee nested object from Disciplinary when employee is excluded', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'disciplinary',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['case_id', 'status'] } // employee is excluded
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await disciplinaryController.listActions(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData).toBeArray();

    const caseItem = resJsonData.find((c: any) => c.id === disciplinaryCaseId);
    expect(caseItem).toBeDefined();
    expect(caseItem.caseId).toBeDefined();
    expect(caseItem.status).toBe('ACTIVE');
    expect(caseItem.employeeId).toBe(employeeId); // kept as structural id
    expect(caseItem.employee).toBeUndefined(); // employee display object stripped!
  });

  it('blocks attempts to edit Disciplinary fields not permitted in write rule (returns 403)', async () => {
    const req = {
      db,
      params: { id: disciplinaryCaseId },
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'disciplinary',
            action: 'edit',
            scope: 'all',
            fields: { mode: 'include', list: ['case_id', 'status'] }
          }
        ]
      },
      body: {
        severity: 'HIGH'
      }
    } as unknown as Request;

    let statusCalledWith: number = 200;
    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        statusCalledWith = code;
        return res;
      }
    } as unknown as Response;

    await disciplinaryController.updateAction(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: severity');
  });

  // ─── Benefits Module Tests ───
  it('restricts Benefits module list/detail responses to only include plan_name, provider, and always-visible fields', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'benefits',
            action: 'view',
            scope: 'all',
            fields: { mode: 'include', list: ['plan_name', 'provider'] }
          }
        ]
      },
      query: {}
    } as unknown as Request;

    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        return res;
      }
    } as unknown as Response;

    await benefitController.listPlans(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData.success).toBe(true);
    expect(resJsonData.data).toBeArray();

    const planItem = resJsonData.data.find((p: any) => p.id === benefitPlanId);
    expect(planItem).toBeDefined();
    expect(planItem.name).toBeDefined();
    expect(planItem.provider).toBe('Aetna');
    expect(planItem.premium).toBeUndefined();
    expect(planItem.coverage).toBeUndefined();
  });

  it('blocks attempts to edit Benefits fields not permitted in write rule (returns 403)', async () => {
    const req = {
      db,
      params: { id: benefitPlanId },
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          {
            module: 'benefits',
            action: 'edit',
            scope: 'all',
            fields: { mode: 'include', list: ['plan_name', 'provider'] }
          }
        ]
      },
      body: {
        premium: 60000
      }
    } as unknown as Request;

    let statusCalledWith: number = 200;
    let resJsonData: any = null;
    const res = {
      json: (body: any) => {
        resJsonData = body;
        return res;
      },
      status: (code: number) => {
        statusCalledWith = code;
        return res;
      }
    } as unknown as Response;

    await benefitController.updatePlan(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: premium');
  });

  // ─── Asset Module Tests ───
  it('strips restricted Asset display fields (value, purchase_cost, vendor, serial) via the asset read field policy', () => {
    // The asset list/get service has a pre-existing bug (bad relation include),
    // so asset read enforcement is verified at the enforcement-logic level using
    // the same read field map the controller applies.
    const assetRow = {
      id: assetId,
      name: 'MacBook Pro E2E',
      serial: 'SN-E2E-123',
      value: 250000,
      purchaseCost: 300000,
      vendor: 'Apple',
      categoryId: assetCategoryId,
      tag: 'AST-E2E',
      status: 'AVAILABLE',
    };

    const restricted = expandFieldRule(
      { mode: 'include', list: ['name'] } as FieldRule,
      FIELD_POLICY_REGISTRY.asset.read,
    );
    const filtered = filterFields(assetRow, restricted, ['id', 'tag', 'status']) as any;
    expect(filtered.name).toBe('MacBook Pro E2E');
    expect(filtered.value).toBeUndefined();
    expect(filtered.purchaseCost).toBeUndefined();
    expect(filtered.vendor).toBeUndefined();
    expect(filtered.serial).toBeUndefined();
    // structural keys survive
    expect(filtered.id).toBe(assetId);
    expect(filtered.status).toBe('AVAILABLE');

    const permitted = expandFieldRule(
      { mode: 'include', list: ['name', 'value', 'purchase_cost', 'vendor'] } as FieldRule,
      FIELD_POLICY_REGISTRY.asset.read,
    );
    const full = filterFields(assetRow, permitted, ['id', 'tag', 'status']) as any;
    expect(full.value).toBe(250000);
    expect(full.purchaseCost).toBe(300000);
    expect(full.vendor).toBe('Apple');
  });

  it('blocks creating an Asset with fields not permitted in write rule (returns 403)', async () => {
    const req = {
      db,
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          { module: 'asset', action: 'create', scope: 'all', fields: { mode: 'include', list: ['name'] } },
        ],
      },
      body: { name: 'New Laptop', value: 999999 },
    } as unknown as Request;

    let statusCalledWith = 200;
    let resJsonData: any = null;
    const res = {
      json: (body: any) => { resJsonData = body; return res; },
      status: (code: number) => { statusCalledWith = code; return res; },
    } as unknown as Response;

    await assetController.createAsset(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: value');
  });

  it('blocks editing Asset fields not permitted in write rule (returns 403)', async () => {
    const req = {
      db,
      params: { id: assetId },
      user: {
        userId,
        workspaceId,
        isSuperAdmin: false,
        detailedPermissions: [
          { module: 'asset', action: 'edit', scope: 'all', fields: { mode: 'include', list: ['name'] } },
        ],
      },
      body: { vendor: 'Dell' },
    } as unknown as Request;

    let statusCalledWith = 200;
    let resJsonData: any = null;
    const res = {
      json: (body: any) => { resJsonData = body; return res; },
      status: (code: number) => { statusCalledWith = code; return res; },
    } as unknown as Response;

    await assetController.updateAsset(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: vendor');
  });
});

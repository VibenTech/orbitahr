import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import employeeController from '../controllers/employeeController';
import type { Request, Response } from 'express';

describe('E2E Field Enforcement Integration Test', () => {
  let db: PrismaClient;
  let workspaceId: string;
  let employeeId: string;
  let userId: string;
  let roleId: string;
  let assignmentId: string;
  let departmentId: string;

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
  });

  afterAll(async () => {
    // Delete in reverse order of foreign keys
    if (employeeId) {
      await db.employee.delete({ where: { id: employeeId } }).catch(() => null);
    }
    if (assignmentId) {
      await db.roleAssignment.delete({ where: { id: assignmentId } }).catch(() => null);
    }
    if (roleId) {
      // Permission rows are automatically cascade deleted when role is deleted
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

    // Call list
    await employeeController.list(req, res);

    expect(resJsonData).not.toBeNull();
    expect(resJsonData.success).toBe(true);
    expect(resJsonData.data).toBeArray();
    
    // Find Alice in the response
    const alice = resJsonData.data.find((e: any) => e.id === employeeId);
    expect(alice).toBeDefined();
    
    // Check that permitted fields are present
    expect(alice.firstName).toBe('Alice');
    expect(alice.lastName).toBe('Smith');
    expect(alice.email).toBe('alice@example.com');
    
    // Check that restricted fields (like salary, address) are NOT present
    expect(alice.salary).toBeUndefined();
    expect(alice.address).toBeUndefined();
  });

  it('blocks attempts to edit fields not permitted in write rule (returns 403)', async () => {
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
        salary: 12000000 // editing salary which is disallowed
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

    // Call update
    await employeeController.update(req, res);

    expect(statusCalledWith).toBe(403);
    expect(resJsonData.success).toBe(false);
    expect(resJsonData.message).toContain('Not permitted to edit: salary');
  });
});

// TST-007 — EmployeeService integration tests
import { describe, it, expect, mock } from 'bun:test';
import { EmployeeService } from '../services/employeeService';

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Returns a minimal fake DB that satisfies all paths exercised in these tests.
 * Individual tests override only the models/methods they need.
 */
function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    user: {
      findUnique: mock(async () => null),
      findFirst: mock(async () => null),
      findMany: mock(async () => []),
      create: mock(async ({ data }: any) => ({
        id: 'new-emp-1',
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role,
        isActive: true,
        department: null,
        manager: null,
        salaryAllowances: [],
      })),
      update: mock(async ({ data }: any) => ({ id: 'emp-1', ...data })),
      count: mock(async () => 2), // default: at least 2 admins so deletion is allowed
    },
    salaryAllowance: {
      findFirst: mock(async () => null),
      createMany: mock(async () => ({ count: 0 })),
      updateMany: mock(async () => ({ count: 0 })),
      create: mock(async (d: any) => d),
      delete: mock(async (d: any) => d),
    },
    leaveType: {
      findMany: mock(async () => []),
    },
    employeeLeaveBalance: {
      createMany: mock(async () => ({ count: 0 })),
    },
    department: {
      findUnique: mock(async () => ({ id: 'dept-1', name: 'Engineering' })),
    },
    auditLog: {
      create: mock(async () => ({})),
    },
    role: {
      findUnique: mock(async () => null),
    },
  };
  return { ...base, ...overrides } as any;
}

const service = new EmployeeService();

// ── createEmployee — duplicate email guard ─────────────────────────────────────

describe('EmployeeService.createEmployee — duplicate email guard', () => {
  it('returns failure when email already exists', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => ({ id: 'existing-user', email: 'dup@example.com' })),
      },
    });
    const result = await service.createEmployee(
      {
        email: 'dup@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'EMPLOYEE',
        hireDate: '2024-01-01',
      },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/already exists/i);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('proceeds when email is unique', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null), // no duplicate
        create: mock(async ({ data }: any) => ({
          id: 'new-emp-1',
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          role: data.role,
          isActive: true,
          department: null,
          manager: null,
          salaryAllowances: [],
        })),
      },
    });
    const result = await service.createEmployee(
      {
        email: 'fresh@example.com',
        firstName: 'John',
        lastName: 'Smith',
        role: 'EMPLOYEE',
        hireDate: '2024-01-01',
      },
      db,
    );
    expect(result.success).toBe(true);
    expect(db.user.create).toHaveBeenCalledTimes(1);
  });
});

// ── createEmployee — role defaults ────────────────────────────────────────────

describe('EmployeeService.createEmployee — field defaults', () => {
  it('sets jobType to ONSITE by default', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null),
        create: mock(async ({ data }: any) => ({ id: 'e1', ...data, department: null, manager: null, salaryAllowances: [] })),
      },
    });
    await service.createEmployee(
      { email: 'a@b.com', firstName: 'A', lastName: 'B', role: 'EMPLOYEE', hireDate: '2024-01-01' },
      db,
    );
    const createCall = db.user.create.mock.calls[0][0];
    expect(createCall.data.jobType).toBe('ONSITE');
  });

  it('sets employmentType to FULL_TIME by default', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null),
        create: mock(async ({ data }: any) => ({ id: 'e1', ...data, department: null, manager: null, salaryAllowances: [] })),
      },
    });
    await service.createEmployee(
      { email: 'c@d.com', firstName: 'C', lastName: 'D', role: 'EMPLOYEE', hireDate: '2024-01-01' },
      db,
    );
    const createCall = db.user.create.mock.calls[0][0];
    expect(createCall.data.employmentType).toBe('FULL_TIME');
  });

  it('sets workingHours to 40 by default', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null),
        create: mock(async ({ data }: any) => ({ id: 'e1', ...data, department: null, manager: null, salaryAllowances: [] })),
      },
    });
    await service.createEmployee(
      { email: 'e@f.com', firstName: 'E', lastName: 'F', role: 'EMPLOYEE', hireDate: '2024-01-01' },
      db,
    );
    const createCall = db.user.create.mock.calls[0][0];
    expect(createCall.data.workingHours).toBe(40);
  });
});

// ── updateEmployee — happy path ────────────────────────────────────────────────

describe('EmployeeService.updateEmployee — happy path', () => {
  it('updates employee and returns success', async () => {
    const existingEmployee = {
      id: 'emp-1',
      email: 'emp@example.com',
      role: 'EMPLOYEE',
      isActive: true,
      managerId: null,
    };
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => existingEmployee),
        update: mock(async ({ data }: any) => ({
          ...existingEmployee,
          ...data,
          department: null,
          manager: null,
          salaryAllowances: [],
        })),
      },
    });
    const result = await service.updateEmployee('emp-1', { firstName: 'Updated', phone: '555-1234' }, db);
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/updated/i);
    expect(db.user.update).toHaveBeenCalledTimes(1);
  });

  it('returns failure when employee does not exist', async () => {
    const db = makeDb();
    const result = await service.updateEmployee('ghost-emp', { firstName: 'Ghost' }, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  it('rejects self-referential manager assignment', async () => {
    const existingEmployee = { id: 'emp-1', email: 'emp@example.com', role: 'EMPLOYEE', isActive: true, managerId: null };
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => existingEmployee),
      },
    });
    const result = await service.updateEmployee('emp-1', { managerId: 'emp-1' }, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/own manager/i);
  });
});

// ── deleteEmployee ─────────────────────────────────────────────────────────────

describe('EmployeeService.deleteEmployee — soft delete', () => {
  it('marks employee as inactive and returns success', async () => {
    const existingEmployee = { id: 'emp-1', email: 'emp@example.com', role: 'EMPLOYEE', isActive: true, roleRef: { isSuperAdmin: false } };
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => existingEmployee),
        update: mock(async ({ data }: any) => ({ id: 'emp-1', ...data })),
        count: mock(async () => 2),
      },
    });
    const result = await service.deleteEmployee('emp-1', { userId: 'admin-1', role: 'ADMIN', isSuperAdmin: true }, db);
    expect(result.success).toBe(true);
    const updateCall = db.user.update.mock.calls[0][0];
    expect(updateCall.data.isActive).toBe(false);
  });

  it('returns failure when employee does not exist', async () => {
    const db = makeDb();
    const result = await service.deleteEmployee('ghost-emp', { userId: 'admin-1', role: 'ADMIN', isSuperAdmin: true }, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  it('prevents admin from deleting their own account', async () => {
    const existingEmployee = { id: 'admin-1', email: 'admin@example.com', role: 'ADMIN', isActive: true, roleRef: { isSuperAdmin: true } };
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => existingEmployee),
      },
    });
    const result = await service.deleteEmployee('admin-1', { userId: 'admin-1', role: 'ADMIN', isSuperAdmin: true }, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/cannot delete your own/i);
  });

  it('prevents deletion of the last remaining admin', async () => {
    const lastAdmin = { id: 'admin-last', email: 'admin@example.com', role: 'ADMIN', isActive: true, roleRef: { isSuperAdmin: true } };
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => lastAdmin),
        count: mock(async () => 1), // only 1 admin left
      },
    });
    const result = await service.deleteEmployee('admin-last', { userId: 'admin-actor', role: 'ADMIN', isSuperAdmin: true }, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/last.*admin/i);
  });

  it('prevents HR from deleting an admin account', async () => {
    const adminEmployee = { id: 'admin-2', email: 'admin2@example.com', role: 'ADMIN', isActive: true, roleRef: { isSuperAdmin: true } };
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => adminEmployee),
        count: mock(async () => 2),
      },
    });
    const result = await service.deleteEmployee('admin-2', { userId: 'hr-user', role: 'HR', isSuperAdmin: false }, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/non-admin.*cannot delete.*admin/i);
  });
});

// ── createEmployee — department validation ─────────────────────────────────────

describe('EmployeeService.createEmployee — department validation', () => {
  it('returns failure when departmentId does not exist in DB', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null),
      },
      department: {
        findUnique: mock(async () => null), // department not found
      },
    });
    const result = await service.createEmployee(
      {
        email: 'emp@test.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'EMPLOYEE',
        hireDate: '2025-01-01',
        departmentId: 'nonexistent-dept',
      },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/department not found/i);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('proceeds when departmentId exists in DB', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null),
        create: mock(async ({ data }: any) => ({
          id: 'new-emp-1',
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          role: data.role,
          isActive: true,
          department: { id: 'dept-1', name: 'Engineering' },
          manager: null,
          salaryAllowances: [],
        })),
      },
      department: {
        findUnique: mock(async () => ({ id: 'dept-1', name: 'Engineering' })),
      },
    });
    const result = await service.createEmployee(
      {
        email: 'emp2@test.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'EMPLOYEE',
        hireDate: '2025-01-01',
        departmentId: 'dept-1',
      },
      db,
    );
    expect(result.success).toBe(true);
    expect(db.user.create).toHaveBeenCalledTimes(1);
  });

  it('skips department check when no departmentId provided', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => null),
        create: mock(async ({ data }: any) => ({
          id: 'new-emp-2',
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          role: data.role,
          isActive: true,
          department: null,
          manager: null,
          salaryAllowances: [],
        })),
      },
    });
    const result = await service.createEmployee(
      { email: 'nodept@test.com', firstName: 'No', lastName: 'Dept', role: 'EMPLOYEE', hireDate: '2025-01-01' },
      db,
    );
    expect(result.success).toBe(true);
    expect(db.department.findUnique).not.toHaveBeenCalled();
  });
});

// ── updateEmployee — role change audit log ─────────────────────────────────────

describe('EmployeeService.updateEmployee — role change audit log', () => {
  it('writes an audit log entry when role is changed', async () => {
    const existingEmployee = { id: 'emp-1', email: 'emp@example.com', role: 'EMPLOYEE', isActive: true, managerId: null };
    const auditCreate = mock(async () => ({}));
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => existingEmployee),
        update: mock(async ({ data }: any) => ({
          ...existingEmployee,
          ...data,
          department: null,
          manager: null,
          salaryAllowances: [],
        })),
      },
      auditLog: { create: auditCreate },
    });
    const result = await service.updateEmployee('emp-1', { role: 'MANAGER' }, db);
    expect(result.success).toBe(true);
    expect(auditCreate).toHaveBeenCalledTimes(1);
    const auditCall = (auditCreate.mock.calls[0] as any[])[0] as any;
    expect(auditCall.data.action).toBe('ROLE_CHANGE');
    expect(auditCall.data.oldValues).toEqual({ role: 'EMPLOYEE' });
    expect(auditCall.data.newValues).toEqual({ role: 'MANAGER' });
  });

  it('does not write an audit log when role is unchanged', async () => {
    const existingEmployee = { id: 'emp-1', email: 'emp@example.com', role: 'EMPLOYEE', isActive: true, managerId: null };
    const auditCreate = mock(async () => ({}));
    const db = makeDb({
      user: {
        ...makeDb().user,
        findUnique: mock(async () => existingEmployee),
        update: mock(async ({ data }: any) => ({
          ...existingEmployee,
          ...data,
          department: null,
          manager: null,
          salaryAllowances: [],
        })),
      },
      auditLog: { create: auditCreate },
    });
    const result = await service.updateEmployee('emp-1', { firstName: 'Updated' }, db);
    expect(result.success).toBe(true);
    expect(auditCreate).not.toHaveBeenCalled();
  });
});

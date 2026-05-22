// TST-003 — AttendanceApprovalService integration tests
import { describe, it, expect, mock } from 'bun:test';
import { AttendanceApprovalService } from '../services/attendanceApprovalService';
import { ManagerScopeError } from '../errors/scopeErrors';

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Builds a minimal mock attendance record.
 * departmentManagerId controls which manager "owns" the employee's department.
 */
function makeAttendanceRecord(id: string, departmentManagerId: string | null = 'mgr-1') {
  return {
    id,
    userId: 'emp-1',
    requiresApproval: true,
    approvalStatus: 'PENDING',
    user: {
      id: 'emp-1',
      firstName: 'Alice',
      lastName: 'Smith',
      email: 'alice@example.com',
      department: departmentManagerId ? { managerId: departmentManagerId } : null,
    },
    approver: null,
  };
}

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    user: {
      findMany: mock(async (args: { where?: { managerId?: string; department?: { managerId?: string } } }) => {
        if (args.where?.managerId === 'mgr-1') return [{ id: 'emp-1' }];
        if (args.where?.department?.managerId === 'mgr-1') return [{ id: 'emp-1' }];
        return [];
      }),
    },
    attendance: {
      findFirst: mock(async () => makeAttendanceRecord('att-1')),
      findMany: mock(async () => [makeAttendanceRecord('att-1')]),
      update: mock(async ({ data }: any) => ({
        id: 'att-1',
        ...data,
        user: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' },
        approver: null,
      })),
      updateMany: mock(async ({ data }: any) => ({ count: 1 })),
      count: mock(async () => 0),
    },
  };
  return { ...base, ...overrides } as any;
}

const service = new AttendanceApprovalService();

// ── updateApprovalStatus — manager scope check ─────────────────────────────────

describe('AttendanceApprovalService.updateApprovalStatus — manager scope', () => {
  it('allows a manager to approve attendance in their own department', async () => {
    // department.managerId === approverId → should pass
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => makeAttendanceRecord('att-1', 'mgr-1')),
        update: mock(async ({ data }: any) => ({
          id: 'att-1',
          ...data,
          user: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' },
          approver: null,
        })),
      },
    });
    const result = await service.updateApprovalStatus('att-1', 'mgr-1', 'APPROVED', db, undefined, 'MANAGER');
    expect((result as any).approvalStatus).toBe('APPROVED');
    expect((result as any).approvedBy).toBe('mgr-1');
  });

  it('throws ManagerScopeError when manager tries to approve outside their team', async () => {
    // department.managerId is 'mgr-1' but approver is 'mgr-2' → scope violation
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => makeAttendanceRecord('att-1', 'mgr-1')),
      },
    });
    await expect(
      service.updateApprovalStatus('att-1', 'mgr-2', 'APPROVED', db, undefined, 'MANAGER'),
    ).rejects.toBeInstanceOf(ManagerScopeError);
  });

  it('throws an error when attendance record is not found', async () => {
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => null),
      },
    });
    await expect(
      service.updateApprovalStatus('ghost-att', 'mgr-1', 'APPROVED', db, undefined, 'MANAGER'),
    ).rejects.toThrow(/not found/i);
  });
});

// ── updateApprovalStatus — HR / ADMIN bypass ──────────────────────────────────

describe('AttendanceApprovalService.updateApprovalStatus — HR/ADMIN bypass', () => {
  it('allows HR to approve attendance in any department', async () => {
    // HR has no department restriction — departmentManagerId is irrelevant
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => makeAttendanceRecord('att-1', 'some-other-mgr')),
        update: mock(async ({ data }: any) => ({
          id: 'att-1',
          ...data,
          user: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' },
          approver: null,
        })),
      },
    });
    const result = await service.updateApprovalStatus('att-1', 'hr-user', 'APPROVED', db, undefined, 'HR');
    expect((result as any).approvalStatus).toBe('APPROVED');
  });

  it('allows ADMIN to approve attendance in any department', async () => {
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => makeAttendanceRecord('att-1', 'some-other-mgr')),
        update: mock(async ({ data }: any) => ({
          id: 'att-1',
          ...data,
          user: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' },
          approver: null,
        })),
      },
    });
    const result = await service.updateApprovalStatus('att-1', 'admin-user', 'APPROVED', db, undefined, 'ADMIN');
    expect((result as any).approvalStatus).toBe('APPROVED');
  });
});

// ── bulkUpdateApprovalStatus — manager scope ───────────────────────────────────

describe('AttendanceApprovalService.bulkUpdateApprovalStatus — manager scope', () => {
  it('throws ManagerScopeError when bulk approval includes out-of-scope records', async () => {
    // Records belong to mgr-1's department, but approver is mgr-2 → scope violation
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findMany: mock(async () => [
          makeAttendanceRecord('att-1', 'mgr-1'),
          makeAttendanceRecord('att-2', 'mgr-1'),
        ]),
        updateMany: mock(async () => ({ count: 2 })),
      },
    });
    await expect(
      service.bulkUpdateApprovalStatus(['att-1', 'att-2'], 'mgr-2', 'APPROVED', db, undefined, 'MANAGER'),
    ).rejects.toBeInstanceOf(ManagerScopeError);
  });

  it('allows bulk approval when all records belong to the manager\'s department', async () => {
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findMany: mock(async () => [
          makeAttendanceRecord('att-1', 'mgr-1'),
          makeAttendanceRecord('att-2', 'mgr-1'),
        ]),
        updateMany: mock(async () => ({ count: 2 })),
      },
    });
    const result = await service.bulkUpdateApprovalStatus(
      ['att-1', 'att-2'],
      'mgr-1',
      'APPROVED',
      db,
      undefined,
      'MANAGER',
    );
    expect((result as any).count).toBe(2);
  });

  it('allows HR to bulk approve any set of records', async () => {
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        // findMany not called for non-MANAGER roles — goes straight to updateMany
        updateMany: mock(async () => ({ count: 3 })),
      },
    });
    const result = await service.bulkUpdateApprovalStatus(
      ['att-1', 'att-2', 'att-3'],
      'hr-user',
      'APPROVED',
      db,
      undefined,
      'HR',
    );
    expect((result as any).count).toBe(3);
  });

  it('throws when one of the bulk records is not found (manager path)', async () => {
    // findMany returns fewer rows than requested → not all found
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findMany: mock(async () => [makeAttendanceRecord('att-1', 'mgr-1')]), // only 1 of 2
        updateMany: mock(async () => ({ count: 1 })),
      },
    });
    await expect(
      service.bulkUpdateApprovalStatus(['att-1', 'att-missing'], 'mgr-1', 'APPROVED', db, undefined, 'MANAGER'),
    ).rejects.toThrow(/not found/i);
  });
});

// ── reject with notes ──────────────────────────────────────────────────────────

describe('AttendanceApprovalService.updateApprovalStatus — reject with notes', () => {
  it('persists rejection notes on the attendance record', async () => {
    const updateMock = mock(async ({ data }: any) => ({
      id: 'att-1',
      ...data,
      user: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' },
      approver: null,
    }));
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => makeAttendanceRecord('att-1', 'mgr-1')),
        update: updateMock,
      },
    });
    await service.updateApprovalStatus(
      'att-1',
      'mgr-1',
      'REJECTED',
      db,
      'Shift overlap with existing approved leave',
      'MANAGER',
    );
    const updateCall = updateMock.mock.calls.at(0)?.[0];
    expect(updateCall).toBeDefined();
    expect(updateCall!.data.approvalStatus).toBe('REJECTED');
    expect(updateCall!.data.approvalNotes).toBe('Shift overlap with existing approved leave');
  });

  it('stores approvedBy and approvedAt on rejection', async () => {
    const updateMock = mock(async ({ data }: any) => ({
      id: 'att-1',
      ...data,
      user: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' },
      approver: null,
    }));
    const db = makeDb({
      attendance: {
        ...makeDb().attendance,
        findFirst: mock(async () => makeAttendanceRecord('att-1', 'mgr-1')),
        update: updateMock,
      },
    });
    await service.updateApprovalStatus('att-1', 'mgr-1', 'REJECTED', db, 'Late without notice', 'MANAGER');
    const updateCall = updateMock.mock.calls.at(0)?.[0];
    expect(updateCall).toBeDefined();
    expect(updateCall!.data.approvedBy).toBe('mgr-1');
    expect(updateCall!.data.approvedAt).toBeInstanceOf(Date);
  });
});

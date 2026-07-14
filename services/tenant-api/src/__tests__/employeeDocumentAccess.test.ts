import { describe, it, expect, mock } from 'bun:test';
import { EmployeeDocumentService } from '../services/hrExtendedService';

describe('EmployeeDocumentService list — IDOR guards', () => {
  const svc = new EmployeeDocumentService();

  it('allows a manager to list documents for their direct report', async () => {
    const findFirst = mock(() => Promise.resolve({ managerId: 'mgr-1' }));
    const findMany = mock(() => Promise.resolve([]));
    const db = { employee: { findFirst }, employeeDocument: { findMany } } as any;

    const r = await svc.list('mgr-1', 'MANAGER', 'rep-1', 'ws-1', db);

    expect(r.success).toBe(true);
    expect(findFirst).toHaveBeenCalled();
    expect(findMany).toHaveBeenCalled();
  });

  it('denies a manager listing documents for an employee who is not a direct report', async () => {
    const findFirst = mock(() => Promise.resolve({ managerId: 'someone-else' }));
    const findMany = mock(() => Promise.resolve([]));
    const db = { employee: { findFirst }, employeeDocument: { findMany } } as any;

    const r = await svc.list('mgr-1', 'MANAGER', 'stranger', 'ws-1', db);

    expect(r.success).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('denies a plain employee listing another employee\'s documents', async () => {
    const findFirst = mock(() => Promise.resolve(null));
    const findMany = mock(() => Promise.resolve([]));
    const db = { employee: { findFirst }, employeeDocument: { findMany } } as any;

    const r = await svc.list('emp-1', 'EMPLOYEE', 'other-emp', 'ws-1', db);

    expect(r.success).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });
});

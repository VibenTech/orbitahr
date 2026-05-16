import { describe, it, expect, mock } from 'bun:test';
import { EmployeeDocumentService } from '../services/hrExtendedService';

describe('EmployeeDocumentService list — IDOR guards', () => {
  const svc = new EmployeeDocumentService();

  it('allows a manager to list documents for their direct report', async () => {
    const findUnique = mock(() => Promise.resolve({ managerId: 'mgr-1' }));
    const findMany = mock(() => Promise.resolve([]));
    const db = { user: { findUnique }, employeeDocument: { findMany } } as any;

    const r = await svc.list('mgr-1', 'MANAGER', 'rep-1', db);

    expect(r.success).toBe(true);
    expect(findUnique).toHaveBeenCalled();
    expect(findMany).toHaveBeenCalled();
  });

  it('denies a manager listing documents for a user who is not a direct report', async () => {
    const findUnique = mock(() => Promise.resolve({ managerId: 'someone-else' }));
    const findMany = mock(() => Promise.resolve([]));
    const db = { user: { findUnique }, employeeDocument: { findMany } } as any;

    const r = await svc.list('mgr-1', 'MANAGER', 'stranger', db);

    expect(r.success).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });
});

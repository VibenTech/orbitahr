import { describe, it, expect, mock } from 'bun:test';
import { EmployeeDocumentService } from '../services/hrExtendedService';

describe('EmployeeDocumentService list — IDOR guards', () => {
  const svc = new EmployeeDocumentService();
  // What a team-scoped `document:view` covers: the manager and their direct report.
  const managerScope = (id: string) => ['mgr-1', 'rep-1'].includes(id);

  it('allows a manager to list documents for their direct report', async () => {
    const findMany = mock(() => Promise.resolve([]));
    const db = { employeeDocument: { findMany } } as any;

    const r = await svc.list('mgr-1', 'rep-1', managerScope, 'ws-1', db);

    expect(r.success).toBe(true);
    expect(findMany).toHaveBeenCalled();
  });

  it('denies a manager listing documents for an employee who is not a direct report', async () => {
    const findMany = mock(() => Promise.resolve([]));
    const db = { employeeDocument: { findMany } } as any;

    const r = await svc.list('mgr-1', 'stranger', managerScope, 'ws-1', db);

    expect(r.success).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('denies a plain employee listing another employee\'s documents', async () => {
    const findMany = mock(() => Promise.resolve([]));
    const db = { employeeDocument: { findMany } } as any;

    const r = await svc.list('emp-1', 'other-emp', (id) => id === 'emp-1', 'ws-1', db);

    expect(r.success).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });
});

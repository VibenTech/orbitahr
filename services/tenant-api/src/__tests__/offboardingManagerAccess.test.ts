import { describe, it, expect, mock } from 'bun:test';
import { OffboardingService } from '../services/offboardingService';

describe('OffboardingService list at team scope', () => {
  it('queries their own exit and those of their reports', async () => {
    const findMany = mock(() => Promise.resolve([]));
    const db = { offboardingProcess: { findMany } } as any;
    const svc = new OffboardingService();

    await svc.list({ employeeId: 'mgr-9', departmentId: null, scope: 'team' }, false, 'ws-1', db);

    expect(findMany).toHaveBeenCalled();
    const firstInvocation = findMany.mock.calls[0] as [unknown] | undefined;
    expect(firstInvocation).toBeDefined();
    const arg = firstInvocation![0] as { where: unknown; take?: number };
    expect(arg.where).toEqual({ deletedAt: null, employee: { workspaceId: 'ws-1', OR: [{ id: 'mgr-9' }, { managerId: 'mgr-9' }] } });
    expect(arg.take).toBe(150);
  });
});

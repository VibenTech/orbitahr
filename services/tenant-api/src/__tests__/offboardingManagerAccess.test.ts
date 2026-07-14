import { describe, it, expect, mock } from 'bun:test';
import { OffboardingService } from '../services/offboardingService';

describe('OffboardingService listForManager', () => {
  it('queries processes where the employee reports to the manager', async () => {
    const findMany = mock(() => Promise.resolve([]));
    const db = { offboardingProcess: { findMany } } as any;
    const svc = new OffboardingService();

    await svc.listForManager('mgr-9', db);

    expect(findMany).toHaveBeenCalled();
    const firstInvocation = findMany.mock.calls[0] as [unknown] | undefined;
    expect(firstInvocation).toBeDefined();
    const arg = firstInvocation![0] as { where: unknown; take?: number };
    expect(arg.where).toEqual({ employee: { managerId: 'mgr-9' }, deletedAt: null });
    expect(arg.take).toBe(150);
  });
});

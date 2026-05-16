import { describe, it, expect, mock } from 'bun:test';
import { OffboardingService } from '../services/offboardingService';

describe('OffboardingService listForManager', () => {
  it('queries processes where the employee reports to the manager', async () => {
    const findMany = mock(() => Promise.resolve([]));
    const db = { offboardingProcess: { findMany } } as any;
    const svc = new OffboardingService();

    await svc.listForManager('mgr-9', db);

    expect(findMany).toHaveBeenCalled();
    const arg = findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ employee: { managerId: 'mgr-9' } });
  });
});

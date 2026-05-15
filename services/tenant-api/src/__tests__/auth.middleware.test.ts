import { describe, it, expect, mock } from 'bun:test';
import { requireRole, requireAdmin, requireHR, requireManager } from '../middleware/auth';
import { UserRole } from '../types';

function makeRes() {
  const res: any = {};
  res.status = mock(() => res);
  res.json = mock(() => res);
  return res;
}

describe('requireRole middleware', () => {
  it('calls next() when user has a matching role', () => {
    const next = mock(() => {});
    const req: any = { user: { role: UserRole.ADMIN } };
    requireAdmin(req, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('returns 403 when user role does not match', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req: any = { user: { role: UserRole.EMPLOYEE } };
    requireAdmin(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('returns 401 when no user is on the request', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req: any = {};
    requireAdmin(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe('requireHR middleware', () => {
  it('allows HR role', () => {
    const next = mock(() => {});
    const req: any = { user: { role: UserRole.HR } };
    requireHR(req, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows ADMIN role', () => {
    const next = mock(() => {});
    const req: any = { user: { role: UserRole.ADMIN } };
    requireHR(req, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('denies EMPLOYEE role', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req: any = { user: { role: UserRole.EMPLOYEE } };
    requireHR(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('denies MANAGER role', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req: any = { user: { role: UserRole.MANAGER } };
    requireHR(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});

describe('requireManager middleware', () => {
  it('allows MANAGER role', () => {
    const next = mock(() => {});
    const req: any = { user: { role: UserRole.MANAGER } };
    requireManager(req, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows ADMIN role', () => {
    const next = mock(() => {});
    const req: any = { user: { role: UserRole.ADMIN } };
    requireManager(req, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('denies EMPLOYEE role', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req: any = { user: { role: UserRole.EMPLOYEE } };
    requireManager(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});

describe('requireRole — custom role sets', () => {
  it('denies when allowed-list is empty', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req: any = { user: { role: UserRole.ADMIN } };
    requireRole([])(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('allows any role in a multi-role list', () => {
    const next = mock(() => {});
    const guard = requireRole([UserRole.MANAGER, UserRole.HR]);
    const req: any = { user: { role: UserRole.MANAGER } };
    guard(req, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});

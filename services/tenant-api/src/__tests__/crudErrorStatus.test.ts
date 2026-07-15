import { describe, it, expect } from 'bun:test';
import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';

/* M-STATUS: CRUD controllers historically mapped every service error to 400.
 * sendCrudError infers the right 4xx (404 not-found, 409 conflict) instead. */

function capture(err: unknown): { status: number; body: any } {
  const out = { status: 0, body: null as any };
  const req = { headers: {}, requestId: 't' } as unknown as Request;
  const res = {
    status(c: number) { out.status = c; return this; },
    json(b: any) { out.body = b; return this; },
  } as unknown as Response;
  sendCrudError(req, res, err, 'Fallback message');
  return out;
}

describe('sendCrudError status mapping', () => {
  it('maps "not found" messages to 404', () => {
    expect(capture(new Error('Employee not found')).status).toBe(404);
    expect(capture(new Error('Leave request does not exist')).status).toBe(404);
  });

  it('maps conflict/duplicate messages to 409', () => {
    expect(capture(new Error('A role with this name already exists')).status).toBe(409);
    expect(capture(new Error('Email is already in use')).status).toBe(409);
  });

  it('maps Prisma P2025 → 404 and P2002 → 409', () => {
    expect(capture(Object.assign(new Error('x'), { code: 'P2025' })).status).toBe(404);
    expect(capture(Object.assign(new Error('x'), { code: 'P2002' })).status).toBe(409);
  });

  it('honors an explicit statusCode on the error', () => {
    expect(capture(Object.assign(new Error('conflict'), { statusCode: 409 })).status).toBe(409);
    expect(capture(Object.assign(new Error('nope'), { statusCode: 403 })).status).toBe(403);
  });

  it('defaults ordinary validation/business errors to 400', () => {
    const r = capture(new Error('Salary cannot be negative'));
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Salary cannot be negative'); // business message passes through
  });

  it('routes a carried 5xx to the 500 branch (message redaction is production-only)', () => {
    const r = capture(Object.assign(new Error('secret internal detail'), { statusCode: 500 }));
    expect(r.status).toBe(500);
  });
});

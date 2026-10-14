import { describe, expect, it } from 'bun:test';
import type { Request, Response } from 'express';
import departmentsRouter from '../routes/departments';

type CapturedResponse = { status: number; body: any };

async function runValidation(method: 'post' | 'patch', body: Record<string, unknown>): Promise<CapturedResponse> {
  const layer = (departmentsRouter as any).stack.find(
    (candidate: any) => candidate.route?.path === (method === 'post' ? '/' : '/:id') && candidate.route?.methods?.[method],
  );
  if (!layer) throw new Error(`Department ${method.toUpperCase()} route not found`);

  // Skip the permission gate and controller; exercise the validators exactly as
  // wired on the route.
  const validators = layer.route.stack.slice(1, -1).map((entry: any) => entry.handle);
  const req = { body, params: method === 'patch' ? { id: 'department-1' } : {}, query: {} } as Request;
  const captured: CapturedResponse = { status: 200, body: null };
  const res = {
    status(code: number) { captured.status = code; return this; },
    json(payload: any) { captured.body = payload; return this; },
  } as unknown as Response;

  for (const validator of validators) {
    let continued = false;
    await validator(req, res, () => { continued = true; });
    if (!continued) break;
  }

  return captured;
}

describe('department route validation', () => {
  it('accepts nullable optional fields when creating a department', async () => {
    const result = await runValidation('post', {
      name: 'Engineering',
      description: null,
      headEmployeeId: null,
      parentId: null,
    });

    expect(result.status).toBe(200);
    expect(result.body).toBeNull();
  });

  it('preserves PATCH semantics while clearing nullable fields', async () => {
    const result = await runValidation('patch', {
      description: null,
      headEmployeeId: null,
      parentId: null,
    });

    expect(result.status).toBe(200);
    expect(result.body).toBeNull();
  });

  it('rejects non-string values for nullable department fields', async () => {
    const invalidFields = {
      description: 'Description must be a string or null',
      headEmployeeId: 'Head employee ID must be a string or null',
      parentId: 'Parent ID must be a string or null',
    };

    for (const [field, message] of Object.entries(invalidFields)) {
      const result = await runValidation('patch', { [field]: 123 });
      expect(result.status).toBe(400);
      expect(result.body.success).toBe(false);
      expect(result.body.message).toContain(message);
    }
  });
});

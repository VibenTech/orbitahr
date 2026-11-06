import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, type World, data } from '../harness';

let w: World;
beforeAll(async () => { w = await setupWorld('smoke'); });

describe('harness smoke', () => {
  it('serves an authenticated request through the real app', async () => {
    const r = await w.hr.api.get('/api/departments');
    expect(r.status).toBe(200);
    const rows = data<any[]>(r);
    expect(rows.map((d: any) => d.name).sort()).toEqual(['Engineering', 'People', 'Sales']);
  });
  it('rejects anonymous requests', async () => {
    expect((await w.anon.get('/api/employees')).status).toBe(401);
  });
});

/** Asset management actions: inventory, assignment, maintenance, history and tenant isolation. */
import { beforeAll, describe, expect, it } from 'bun:test';
import { data, setupWorld, type World } from '../harness';

let w: World;
const createdId = (r: Parameters<typeof data>[0]): string => data(r).id;
beforeAll(async () => { w = await setupWorld('assetqa'); });

describe('Asset lifecycle', () => {
  it('starting a repair takes the asset out of circulation until it is done', async () => {
    const id = createdId(await w.hr.api.post('/api/assets', { name: 'Docking station', category: 'other' }));
    const jobId = createdId(await w.hr.api.post('/api/assets/maintenance', { assetId: id, type: 'Repair', status: 'Scheduled' }));
    await w.hr.api.patch(`/api/assets/maintenance/${jobId}`, { status: 'In Progress' });
    expect((await w.hr.api.post(`/api/assets/${id}/assign`, { employeeId: w.employee.employeeId })).status).toBe(400);
    await w.hr.api.patch(`/api/assets/maintenance/${jobId}`, { status: 'Completed' });
    const late = await w.hr.api.post(`/api/assets/${id}/assign`, { employeeId: w.employee.employeeId, expectedReturn: '2020-01-01' });
    expect(late.status, JSON.stringify(late.body)).toBe(400);
    expect((await w.hr.api.post(`/api/assets/${id}/assign`, { employeeId: w.employee.employeeId })).status).toBeLessThan(300);
    expect((await w.hr.api.patch(`/api/assets/${id}`, { status: 'RETIRED' })).status).toBe(400);
  });
  it('a serial number can only be registered once', async () => {
    const serialNumber = `KB-${w.run}`;
    const first = createdId(await w.hr.api.post('/api/assets', { name: 'Keyboard', category: 'other', serialNumber }));
    const again = await w.hr.api.post('/api/assets', { name: 'Keyboard', category: 'other', serialNumber: serialNumber.toLowerCase() });
    expect(again.status, JSON.stringify(again.body)).toBe(409);
    const second = createdId(await w.hr.api.post('/api/assets', { name: 'Keyboard', category: 'other' }));
    expect((await w.hr.api.patch(`/api/assets/${second}`, { serialNumber })).status).toBe(409);
    expect((await w.hr.api.patch(`/api/assets/${first}`, { serialNumber, location: 'Desk 4' })).status).toBe(200);
  });
  it('is worth its purchase price until another value is recorded', async () => {
    const created = await w.owner.api.post('/api/assets', { name: w.uniq('Monitor'), category: 'it', purchasePrice: 900 });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(data<any>(created).currentValue).toBe(900);
  });

  it('creates, assigns, tracks, returns and duplicates inventory with workspace scoping', async () => {
    expect((await w.noperm.api.post('/api/assets', { name: 'Denied laptop' })).status).toBe(403);
    expect((await w.owner.api.post('/api/assets', { name: '' })).status).toBe(400);

    const created = await w.owner.api.post('/api/assets', {
      name: w.uniq('Laptop'), category: 'it', serialNumber: `SN-${w.run}`,
      condition: 'NEW', location: 'HQ', purchasePrice: 125000, currentValue: 110000,
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const asset = data<any>(created);
    expect(asset.assetTag).toMatch(/^AST-\d+$/);
    expect(asset.status).toBe('AVAILABLE');
    expect((await w.outsider.api.get(`/api/assets/${asset.id}`)).status).toBe(404);
    expect(data<any[]>(await w.outsider.api.get('/api/assets')).some((row) => row.id === asset.id)).toBe(false);
    expect((await w.outsider.api.get(`/api/assets/${asset.id}/history`)).status).toBe(404);
    expect((await w.outsider.api.patch(`/api/assets/${asset.id}`, { name: 'Cross-tenant edit' })).status).toBe(404);

    const assigned = await w.owner.api.post(`/api/assets/${asset.id}/assign`, {
      employeeId: w.employee.employeeId, expectedReturn: new Date(Date.now() + 86400000 * 30).toISOString(),
      condition: 'GOOD', notes: 'Issued for QA',
    });
    expect(assigned.status, JSON.stringify(assigned.body)).toBe(200);
    expect(data<any>(assigned)).toMatchObject({ status: 'ASSIGNED', assignedToId: w.employee.employeeId });
    const employeeAssets = data<any[]>(await w.employee.api.get('/api/assets'));
    expect(employeeAssets.some((row) => row.id === asset.id)).toBe(true);
    expect(data<any[]>(await w.peer.api.get('/api/assets')).some((row) => row.id === asset.id)).toBe(false);

    const history = await w.owner.api.get(`/api/assets/${asset.id}/history`);
    expect(history.status).toBe(200);
    expect(JSON.stringify(history.body)).toMatch(/ASSIGNED/);
    const maintenance = await w.owner.api.post('/api/assets/maintenance', {
      assetId: asset.id, type: 'Repair', status: 'Scheduled', cost: 2500, notes: 'Keyboard replacement',
    });
    expect(maintenance.status).toBe(201);
    expect((await w.owner.api.get('/api/assets/maintenance')).status).toBe(200);
    expect((await w.owner.api.patch(`/api/assets/${asset.id}`, { status: 'BROKEN' })).status).toBe(400);

    const returned = await w.owner.api.post(`/api/assets/${asset.id}/unassign`, { notes: 'Returned in good order' });
    expect(returned.status).toBe(200);
    expect(data<any>(returned)).toMatchObject({ status: 'AVAILABLE', assignedToId: null });
    expect((await w.owner.api.post(`/api/assets/${asset.id}/unassign`, {})).status).toBe(400);

    const duplicate = await w.owner.api.post(`/api/assets/${asset.id}/duplicate`, {});
    expect(duplicate.status).toBe(201);
    expect(data<any>(duplicate).assetTag).not.toBe(asset.assetTag);
    expect((await w.owner.api.del(`/api/assets/${data<any>(duplicate).id}`)).status).toBe(200);
    expect((await w.owner.api.del(`/api/assets/${asset.id}`)).status).toBe(200);
  });
});

import { afterAll, describe, expect, it } from 'bun:test';
import express, { type Request, type RequestHandler } from 'express';
import type { AddressInfo } from 'node:net';
import { deviceAuthLimiter, deviceAuthIpLimiter } from '../middleware/rateLimiting';

const app = express();
app.use((req, _res, next) => {
  req.tenant = { slug: req.header('x-tenant-slug') ?? 'test' } as Request['tenant'];
  next();
});
app.use(deviceAuthIpLimiter as unknown as RequestHandler, deviceAuthLimiter as unknown as RequestHandler);
app.get('/', (req, res) => {
  if (req.query.CommKey === 'correct') {
    req.device = { id: 'device' } as NonNullable<Request['device']>;
    res.type('text/plain').send('OK');
  } else res.status(401).type('text/plain').send('Unauth');
});
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
afterAll(() => server.close());
async function attempt(tenant: string, serial: string, key = 'wrong') {
  const response = await fetch(`${url}/?SN=${serial}&CommKey=${key}`, { headers: { 'x-tenant-slug': tenant } });
  await response.text();
  return response;
}

describe('device CommKey brute-force limits', () => {
  it('blocks after ten failed attempts for a serial and returns Retry-After', async () => {
    for (let i = 0; i < 10; i++) expect((await attempt('serial-test', 'one')).status).toBe(401);
    const blocked = await attempt('serial-test', 'one');
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await attempt('serial-test', 'two')).status).toBe(401);
    expect((await attempt('other-tenant', 'one')).status).toBe(401);
  });
  it('does not count successful heartbeats against failed-auth quotas', async () => {
    for (let i = 0; i < 70; i++) expect((await attempt('heartbeats', 'device', 'correct')).status).toBe(200);
  });
  it('limits attempts from one network even when serials rotate', async () => {
    for (let i = 0; i < 60; i++) expect((await attempt('network-test', `serial-${i}`)).status).toBe(401);
    expect((await attempt('network-test', 'serial-61')).status).toBe(429);
  });
});

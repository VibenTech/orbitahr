import { afterAll, describe, expect, it, spyOn } from 'bun:test';
import express, { type Request } from 'express';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import { uploadController } from '../controllers/uploadController';
import { storageService } from '../services/storageService';

const stat = spyOn(storageService, 'statObject').mockResolvedValue({ size: 5, metaData: { 'content-type': 'image/png' } });
const get = spyOn(storageService, 'getObject').mockImplementation(async () => Readable.from(Buffer.from('image')));
const app = express();
app.get('/tenants/:slug/:category/:filename', (req, res) => {
  req.tenant = { slug: 'acme' } as Request['tenant'];
  return uploadController.serveFile(req, res);
});
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
afterAll(() => { server.close(); stat.mockRestore(); get.mockRestore(); });

async function request(path: string) {
  const res = await fetch(base + path);
  const body = await res.text();
  return { res, body };
}

describe('public avatar/logo object scoping', () => {
  it('serves the exact tenant prefix and sends nosniff', async () => {
    for (const category of ['avatars', 'logos']) {
      const { res, body } = await request(`/tenants/acme/${category}/random.png`);
      expect(res.status).toBe(200);
      expect(body).toBe('image');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(get).toHaveBeenLastCalledWith(`tenants/acme/${category}/random.png`);
    }
  });
  it('rejects a different tenant before accessing object storage', async () => {
    stat.mockClear(); get.mockClear();
    expect((await request('/tenants/other/avatars/random.png')).res.status).toBe(403);
    expect(stat).not.toHaveBeenCalled(); expect(get).not.toHaveBeenCalled();
  });
  it('rejects encoded traversal, slashes, backslashes and invalid categories', async () => {
    stat.mockClear(); get.mockClear();
    for (const name of ['%252e%252e%252fsecret.png', 'a%2Fb.png', 'a%5Cb.png']) {
      expect((await request(`/tenants/acme/avatars/${name}`)).res.status).toBe(400);
    }
    expect((await request('/tenants/acme/private/random.png')).res.status).toBe(400);
    expect(stat).not.toHaveBeenCalled(); expect(get).not.toHaveBeenCalled();
  });
  it('does not extend public access to documents, payslips or resumes', async () => {
    for (const category of ['documents', 'payslips', 'resumes']) {
      expect((await request(`/tenants/acme/${category}/random.pdf`)).res.status).toBe(403);
    }
  });
});

import { afterEach, describe, expect, it, mock } from 'bun:test';
import { NextRequest } from 'next/server';

const store = new Map<string, string>();
const cookieWrites: string[] = [];
mock.module('next/headers', () => ({
  cookies: async () => ({
    get: (key: string) => store.has(key) ? { value: store.get(key)! } : undefined,
    set: (key: string, value: string) => { store.set(key, value); cookieWrites.push(key); },
    delete: (key: string) => { store.delete(key); },
  }),
  headers: async () => new Headers({ host: 'acme.orbitahr.app' }),
}));

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; store.clear(); cookieWrites.length = 0; });
const failingFetch = () => { globalThis.fetch = Object.assign(mock(async () => { throw new TypeError('fetch failed'); }), { preconnect: originalFetch.preconnect }); };
const profile = (user: object) => { globalThis.fetch = Object.assign(mock(async () => Response.json({ success: true, data: user })), { preconnect: originalFetch.preconnect }); };

const { proxy: guard } = await import('../src/proxy');
const campaigns = await import('../src/app/api/marketing/campaigns/route');
const { requireSettingsPermission } = await import('../src/lib/server-settings-auth');
const login = await import('../src/app/api/auth/login/route');
const proxy = await import('../src/app/api/[...path]/route');
const impersonate = await import('../src/app/api/auth/impersonate/route');

it('allows anonymous recovery pages while protecting the dashboard', () => {
  for (const path of ['/forgot-password', '/reset-password?token=reset-token']) {
    const response = guard(new NextRequest(`https://acme.orbitahr.app${path}`));
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  }
  expect(guard(new NextRequest('https://acme.orbitahr.app/')).status).toBe(307);
});

describe('administrative mail route authorization', () => {
  it('forwards email settings reads, writes, and test sends to the tenant API', async () => {
    const forwarded: Array<{ url: string; method: string }> = [];
    globalThis.fetch = Object.assign(mock(async (input: RequestInfo | URL, init?: RequestInit) => {
      forwarded.push({ url: String(input), method: init?.method ?? 'GET' });
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }), { preconnect: originalFetch.preconnect });
    const requests = [
      ['GET', ['settings', 'email-notifications']],
      ['PUT', ['settings', 'email-notifications']],
      ['GET', ['settings', 'email-delivery']],
      ['PUT', ['settings', 'email-delivery']],
      ['POST', ['settings', 'email-delivery', 'test']],
    ] as const;
    for (const [method, path] of requests) {
      const response = await proxy[method](
        new NextRequest(`https://acme.orbitahr.app/api/${path.join('/')}`, { method }),
        { params: Promise.resolve({ path: [...path] }) },
      );
      expect(response.status).toBe(401);
    }
    expect(forwarded.map(({ url, method }) => `${method} ${new URL(url).pathname}`)).toEqual([
      'GET /api/settings/email-notifications',
      'PUT /api/settings/email-notifications',
      'GET /api/settings/email-delivery',
      'PUT /api/settings/email-delivery',
      'POST /api/settings/email-delivery/test',
    ]);
    expect((await campaigns.POST(new Request('https://acme.orbitahr.app/api/marketing/campaigns', { method: 'POST', body: '{"testRecipient":"victim@example.test"}' }))).status).toBe(401);
  });

  it('requires the matching settings action from the verified profile', async () => {
    store.set('auth_token', 'valid-session');
    profile({ isSuperAdmin: false, permissions: ['settings:view'] });
    expect(await requireSettingsPermission('view')).toBeNull();
    expect((await requireSettingsPermission('edit'))?.status).toBe(403);
    profile({ isSuperAdmin: true, permissions: [] });
    expect(await requireSettingsPermission('edit')).toBeNull();
  });

  it('fails closed when auth verification is unavailable', async () => {
    store.set('auth_token', 'session');
    failingFetch();
    expect((await requireSettingsPermission('edit'))?.status).toBe(502);
  });
});

describe('upstream failures', () => {
  it('does not create a simulated login session', async () => {
    failingFetch();
    const response = await login.POST(new NextRequest('https://acme.orbitahr.app/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'a@example.test', password: 'wrong' }) }));
    expect(response.status).toBe(502);
    expect((await response.json()).success).toBe(false);
    expect(cookieWrites).toEqual([]);
  });

  it('returns failure for reads, profile hydration, and writes rather than fabricated success', async () => {
    failingFetch();
    for (const [method, path] of [['GET', 'auth/profile'], ['GET', 'employees'], ['POST', 'employees'], ['PATCH', 'employees/id'], ['DELETE', 'employees/id']]) {
      const response = await proxy[method as 'GET' | 'POST' | 'PATCH' | 'DELETE'](
        new NextRequest(`https://acme.orbitahr.app/api/${path}`, { method }),
        { params: Promise.resolve({ path: path!.split('/') }) },
      );
      expect(response.status).toBe(502);
      expect((await response.json()).success).toBe(false);
    }
  });

  it('reports a timed-out mutation as 504', async () => {
    globalThis.fetch = Object.assign(mock(async () => { throw new DOMException('Timed out', 'TimeoutError'); }), { preconnect: originalFetch.preconnect });
    const response = await proxy.POST(new NextRequest('https://acme.orbitahr.app/api/employees', { method: 'POST' }), { params: Promise.resolve({ path: ['employees'] }) });
    expect(response.status).toBe(504);
    expect((await response.json()).success).toBe(false);
  });
});

describe('impersonation cookie exchange', () => {
  it('accepts a server-verified impersonation payload and clears any previous refresh session', async () => {
    store.set('refresh_token', 'old-refresh');
    profile({ isImpersonated: true, tenantSlug: 'acme', workspaceId: 'ws', exp: Math.floor(Date.now() / 1000) + 900 });
    const response = await impersonate.GET(new NextRequest('https://acme.orbitahr.app/api/auth/impersonate?token=signed-token'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://acme.orbitahr.app/');
    expect(store.get('auth_token')).toBe('signed-token');
    expect(store.get('tenant_slug')).toBe('acme');
    expect(store.has('refresh_token')).toBe(false);
  });

  it('rejects ordinary tokens and cross-tenant impersonation payloads without setting cookies', async () => {
    for (const payload of [
      { isImpersonated: false, tenantSlug: 'acme', workspaceId: 'ws' },
      { isImpersonated: true, tenantSlug: 'other', workspaceId: 'ws' },
    ]) {
      profile(payload);
      const response = await impersonate.GET(new NextRequest('https://acme.orbitahr.app/api/auth/impersonate?token=invalid'));
      expect(response.status).toBe(401);
      expect(cookieWrites).toEqual([]);
    }
  });
});

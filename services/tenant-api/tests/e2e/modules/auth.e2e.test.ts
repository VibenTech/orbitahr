/** Authentication & sessions — docs/modules/auth.md */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, request, as, db, PASSWORD, sentEmails, type World } from '../harness';

let w: World;
beforeAll(async () => { w = await setupWorld('auth'); });

const login = (email: string, password: string) => request('POST', '/api/auth/login', { email, password });
const cookieOf = (r: { headers: Headers }) => /refreshToken=([^;]+)/.exec(r.headers.get('set-cookie') ?? '')?.[1];

describe('Login', () => {
  it('signs in with valid credentials and returns token + effective permissions', async () => {
    const r = await login(w.employee.email, PASSWORD);
    expect(r.status).toBe(200);
    const u = r.body.data.user ?? r.body.data;
    const token = r.body.data.token ?? r.body.data.accessToken;
    expect(typeof token).toBe('string');
    expect(u.email ?? r.body.data.user?.email).toBe(w.employee.email);
    expect(cookieOf(r)).toBeTruthy();
    const me = await as(token).get('/api/auth/profile');
    expect(me.status).toBe(200);
  });

  it('refuses a wrong password with the same message as an unknown email', async () => {
    const bad = await login(w.employee.email, 'wrong-password');
    const unknown = await login(`nobody.${w.run}@e2e.test`, 'whatever123');
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.message).toBe(unknown.body.message);
  });

  it('refuses a suspended account', async () => {
    const u = await db.user.create({ data: { email: `susp.${w.run}@e2e.test`, status: 'SUSPENDED', passwordHash: (await db.user.findUnique({ where: { id: w.peer.userId } }))!.passwordHash } });
    await db.workspaceMembership.create({ data: { userId: u.id, workspaceId: w.wsA, status: 'ACTIVE' } });
    expect((await login(u.email, PASSWORD)).status).toBe(401);
  });

  it('refuses an account with no active workspace membership', async () => {
    const u = await db.user.create({ data: { email: `nomember.${w.run}@e2e.test`, status: 'ACTIVE', passwordHash: (await db.user.findUnique({ where: { id: w.peer.userId } }))!.passwordHash } });
    expect((await login(u.email, PASSWORD)).status).toBe(401);
  });

  it('a token is only valid with its own tenant slug', async () => {
    const r = await request('GET', '/api/auth/profile', undefined, { token: w.hr.token, slug: 'another-tenant' });
    expect(r.status).toBe(403);
  });
});

describe('Refresh-token rotation', () => {
  it('rotates on refresh, and replaying an old refresh token revokes the session', async () => {
    const first = await login(w.peer.email, PASSWORD);
    const rt1 = cookieOf(first)!;
    const refreshed = await request('POST', '/api/auth/refresh', {}, { headers: { Cookie: `refreshToken=${rt1}` } });
    expect(refreshed.status).toBe(200);
    const rt2 = cookieOf(refreshed)!;
    expect(rt2).not.toBe(rt1);

    const replay = await request('POST', '/api/auth/refresh', {}, { headers: { Cookie: `refreshToken=${rt1}` } });
    expect(replay.status).toBe(401);
    // the whole family is gone — even the newest token no longer works
    const after = await request('POST', '/api/auth/refresh', {}, { headers: { Cookie: `refreshToken=${rt2}` } });
    expect(after.status).toBe(401);
  });

  it('a fresh login drops the previous session (single-session model)', async () => {
    const a = cookieOf(await login(w.manager.email, PASSWORD))!;
    await login(w.manager.email, PASSWORD);
    expect((await request('POST', '/api/auth/refresh', {}, { headers: { Cookie: `refreshToken=${a}` } })).status).toBe(401);
  });

  it('logout ends the refresh session', async () => {
    const rt = cookieOf(await login(w.hr.email, PASSWORD))!;
    const out = await request('POST', '/api/auth/logout', {}, { token: w.hr.token, headers: { Cookie: `refreshToken=${rt}` } });
    expect(out.status).toBe(200);
    expect((await request('POST', '/api/auth/refresh', {}, { headers: { Cookie: `refreshToken=${rt}` } })).status).toBe(401);
  });
});

describe('Workspace switching', () => {
  it('switches to a workspace the user belongs to', async () => {
    await db.workspaceMembership.create({ data: { userId: w.hr.userId, workspaceId: w.wsB, status: 'ACTIVE' } });
    const r = await w.hr.api.post('/api/auth/switch-workspace', { workspaceId: w.wsB });
    expect(r.status).toBe(200);
    expect(r.body.data.workspaceId ?? r.body.data.user?.workspaceId).toBe(w.wsB);
  });
  it('refuses a workspace the user does not belong to', async () => {
    const r = await w.employee.api.post('/api/auth/switch-workspace', { workspaceId: w.wsB });
    expect([403, 404]).toContain(r.status);
  });
  it('requires a workspaceId', async () => {
    expect((await w.employee.api.post('/api/auth/switch-workspace', {})).status).toBe(400);
  });
});

describe('Passwords', () => {
  it('change-password needs the current password', async () => {
    const r = await w.noperm.api.post('/api/auth/change-password', { currentPassword: 'nope', newPassword: 'Another-Pass1!' });
    expect(r.status).toBe(400);
  });

  it('change-password works and the new password signs in', async () => {
    const r = await w.noperm.api.post('/api/auth/change-password', { currentPassword: PASSWORD, newPassword: 'Changed-Pass1!' });
    expect(r.status).toBe(200);
    expect((await login(w.noperm.email, 'Changed-Pass1!')).status).toBe(200);
    expect((await login(w.noperm.email, PASSWORD)).status).toBe(401);
  });

  it('forgot-password never reveals whether an account exists', async () => {
    const known = await request('POST', '/api/auth/forgot-password', { email: w.peer.email });
    const unknown = await request('POST', '/api/auth/forgot-password', { email: `ghost.${w.run}@e2e.test` });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
  });

  it('reset link works once, signs the user out everywhere, and expires after use', async () => {
    const before = cookieOf(await login(w.peer.email, PASSWORD))!;
    sentEmails.length = 0;
    await request('POST', '/api/auth/forgot-password', { email: w.peer.email });
    await new Promise((r) => setTimeout(r, 100));
    const mail = sentEmails.find((e) => e.to === w.peer.email);
    expect(mail, 'reset email sent').toBeTruthy();
    const token = decodeURIComponent(/token=([^"&<\s]+)/.exec(mail!.html)![1]);

    const reset = await request('POST', '/api/auth/reset-password', { token, newPassword: 'Reset-Pass1!' });
    expect(reset.status).toBe(200);
    expect((await login(w.peer.email, 'Reset-Pass1!')).status).toBe(200);
    // sessions issued before the reset are revoked
    expect((await request('POST', '/api/auth/refresh', {}, { headers: { Cookie: `refreshToken=${before}` } })).status).toBe(401);
    // single use
    expect((await request('POST', '/api/auth/reset-password', { token, newPassword: 'Again-Pass1!' })).status).toBe(400);
  });

  it('rejects a reset to a too-short password', async () => {
    expect((await request('POST', '/api/auth/reset-password', { token: 'x', newPassword: 'short' })).status).toBe(400);
  });
});

describe('Profile', () => {
  it('returns the caller\'s own profile', async () => {
    const r = await w.employee.api.get('/api/auth/profile');
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toContain(w.employee.email);
    expect(JSON.stringify(r.body)).not.toContain('passwordHash');
  });
  it('lets the caller update their own profile', async () => {
    const r = await w.employee.api.put('/api/auth/profile', { phone: '+1 555 0199' });
    expect(r.status).toBeLessThan(300);
  });
});

describe('Token checks', () => {
  it('rejects a malformed token', async () => {
    expect((await request('GET', '/api/auth/profile', undefined, { token: 'not-a-jwt' })).status).toBe(401);
  });
  it('rejects a user who was deactivated after the token was issued', async () => {
    const p = w.outsider;
    await db.user.update({ where: { id: p.userId }, data: { status: 'SUSPENDED' } });
    expect((await p.api.get('/api/auth/profile')).status).toBe(401);
    await db.user.update({ where: { id: p.userId }, data: { status: 'ACTIVE' } });
  });
  it('rejects a user whose workspace membership was revoked', async () => {
    const m = await db.workspaceMembership.findFirst({ where: { userId: w.outsider.userId, workspaceId: w.wsB } });
    await db.workspaceMembership.update({ where: { id: m!.id }, data: { status: 'REVOKED' } });
    expect((await w.outsider.api.get('/api/auth/profile')).status).toBe(403);
    await db.workspaceMembership.update({ where: { id: m!.id }, data: { status: 'ACTIVE' } });
  });
});

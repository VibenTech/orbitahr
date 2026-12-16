/**
 * E2E harness — drives the REAL tenant-api Express app (app.ts: every router,
 * validator, RBAC gate, controller, service and Prisma query) over HTTP against
 * a disposable PostgreSQL test database.
 *
 * Only three things are substituted:
 *   1. Tenant resolution (normally a master-DB lookup by subdomain) — every
 *      request is pinned to the test tenant DB with all plan features enabled.
 *   2. Outbound email — recorded in `sentEmails` instead of hitting Resend/SMTP.
 *   3. Rate limits — raised via env (see env.ts).
 *
 * Each test file calls setupWorld() to get its own isolated pair of workspaces
 * and a fixed cast of personas, so files never see each other's data.
 */
import './env';
import { mock } from 'bun:test';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/tenant-client';
import { buildSystemRoles, SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import { TEST_DATABASE_URL } from './env';

export const TENANT_SLUG = 'e2e';
export const PASSWORD = 'E2e-Passw0rd!';

/** Every plan feature flag, so no module is hidden behind a plan in tests. */
export const ALL_FEATURES = [
  'analytics', 'onboarding', 'offboarding', 'attendance', 'biometric', 'leave', 'overtime', 'schedules',
  'payroll', 'expenses', 'leave-encashment', 'benefits', 'performance', 'succession', 'workforce',
  'team-pulse', 'recognition', 'disciplinary', 'wellness', 'recruitment', 'interviews', 'projects',
  'communication', 'announcements', 'compliance', 'notifications', 'audit-logs', 'documents', 'assets',
];

export const db = new PrismaClient({ datasources: { db: { url: TEST_DATABASE_URL } } });

/** The company's plan as requests see it. Change it with `withPlan`, which puts it back. */
const plan = { features: ALL_FEATURES, maxUsers: 100_000, maxWorkspaces: 100_000, plan: 'ENTERPRISE', isActive: true, trialEndsAt: null as Date | null };
export async function withPlan<T>(changes: Partial<typeof plan>, run: () => Promise<T>): Promise<T> {
  const before = { ...plan };
  Object.assign(plan, changes);
  try {
    return await run();
  } finally {
    Object.assign(plan, before);
  }
}

// ── 1. Tenant resolution → test DB ──────────────────────────────────────────
const realMiddleware = await import('@orbitahr/shared-middleware');
mock.module('@orbitahr/shared-middleware', () => ({
  ...realMiddleware,
  initTenantResolver: () => undefined,
  resolveTenantMiddleware: (req: Request, _res: Response, next: NextFunction) => {
    (req as any).tenant = {
      slug: TENANT_SLUG, tenantId: 'e2e-tenant', name: 'E2E Corp', logoUrl: null, dbName: 'orbitahr_tenant_test',
      secretsPath: '', ...plan,
    };
    next();
  },
  getTenantDbMiddleware: (req: Request, _res: Response, next: NextFunction) => {
    (req as any).db = db;
    next();
  },
}));

// ── 2. Email capture ────────────────────────────────────────────────────────
export interface SentEmail { to: string; subject: string; html: string }
export const sentEmails: SentEmail[] = [];
const { emailService } = await import('../../src/services/emailService');
(emailService as any).send = async (to: string, subject: string, html: string) => {
  sentEmails.push({ to, subject, html });
};
/** Emails sent to `to` (optionally whose subject matches `subject`). Fire-and-forget senders may lag a tick. */
export async function emailsTo(to: string, subject?: RegExp): Promise<SentEmail[]> {
  // Email dispatch is intentionally fire-and-forget in HTTP handlers; allow
  // its preference lookup and recipient query to finish before asserting.
  const found = () => sentEmails.filter((e) => e.to === to && (!subject || subject.test(e.subject)));
  await new Promise((r) => setTimeout(r, 300));
  // A busy machine can take longer; give a missing email up to 1.5s before calling it missing.
  for (let i = 0; i < 12 && found().length === 0; i++) await new Promise((r) => setTimeout(r, 100));
  return found();
}

// ── App server (one per process) ────────────────────────────────────────────
let baseUrl: string | null = null;
async function server(): Promise<string> {
  if (baseUrl) return baseUrl;
  const { default: app } = await import('../../src/app');
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  srv.unref();
  baseUrl = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  return baseUrl;
}

// ── HTTP client ─────────────────────────────────────────────────────────────
export interface ApiResult<T = any> { status: number; body: T; headers: Headers; text: string }

export interface RequestOptions {
  token?: string | null;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | undefined>;
  /** Raw body (e.g. FormData) instead of JSON. */
  raw?: BodyInit;
  /** Defaults to TENANT_SLUG; pass null to omit the header. */
  slug?: string | null;
}

export async function request<T = any>(
  method: string,
  path: string,
  body?: unknown,
  opts: RequestOptions = {},
): Promise<ApiResult<T>> {
  const url = new URL(path, await server());
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.slug !== null) headers['X-Tenant-Slug'] = opts.slug ?? TENANT_SLUG;
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let payload: BodyInit | undefined = opts.raw;
  if (body !== undefined && payload === undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(url, { method, headers, body: payload, signal: opts.signal });
  const text = await res.text();
  let parsed: any = text;
  try { parsed = text ? JSON.parse(text) : null; } catch { /* non-JSON (CSV, PDF, SSE…) */ }
  return { status: res.status, body: parsed, headers: res.headers, text };
}

/** A client bound to one persona's token. */
export function as(token: string | null) {
  const call = <T = any>(method: string) => (path: string, body?: unknown, opts: RequestOptions = {}) =>
    request<T>(method, path, body, { ...opts, token: opts.token === undefined ? token : opts.token });
  return { get: call('GET'), post: call('POST'), put: call('PUT'), patch: call('PATCH'), del: call('DELETE') };
}
export type Client = ReturnType<typeof as>;

export function tokenFor(p: { userId: string; email: string }, workspaceId: string): string {
  return jwt.sign(
    { userId: p.userId, email: p.email, tenantSlug: TENANT_SLUG, workspaceId },
    process.env.JWT_SECRET!,
    { expiresIn: '2h' },
  );
}

// ── Seeding ─────────────────────────────────────────────────────────────────
const toModule = (m: string) => m.replace(/-/g, '_') as any;
const toUpper = (v: string) => v.toUpperCase() as any;

let rolesSeeded: Promise<Map<string, string>> | null = null;
/** Org-wide system roles (shared by every world — roles are tenant-global, like production). */
export function systemRoles(): Promise<Map<string, string>> {
  return (rolesSeeded ??= (async () => {
    const ids = new Map<string, string>();
    for (const def of buildSystemRoles()) {
      const role =
        (await db.role.findFirst({ where: { workspaceId: null, name: def.name }, select: { id: true } })) ??
        (await db.role.create({
          data: { name: def.name, kind: 'ORGANIZATION', description: def.description, color: def.color, isSystem: true },
          select: { id: true },
        }));
      // Upsert, then prune — never delete-all-then-recreate, which leaves a
      // window where the role holds no permissions and a concurrent request
      // (another test file, a cache refill) sees a spurious 403.
      for (const p of def.permissions) {
        const key = { roleId: role.id, module: toModule(p.module), action: toUpper(p.action) };
        const values = { scope: toUpper(p.scope), effect: 'ALLOW' as const, fieldMode: toUpper(p.fieldMode ?? 'all'), fieldList: p.fieldList ?? [] };
        await db.permission.upsert({ where: { roleId_module_action: key }, update: values, create: { ...key, ...values } });
      }
      await db.permission.deleteMany({
        where: { roleId: role.id, NOT: { OR: def.permissions.map((p) => ({ module: toModule(p.module), action: toUpper(p.action) })) } },
      });
      ids.set(def.name, role.id);
    }
    await db.effectivePermissionCache.deleteMany({});
    return ids;
  })());
}

export interface Persona {
  key: string;
  userId: string;
  email: string;
  employeeId: string;
  departmentId: string;
  workspaceId: string;
  token: string;
  api: Client;
}

export interface World {
  run: string;
  wsA: string;
  wsB: string;
  dept: { engineering: string; sales: string; hr: string; other: string };
  /** Workspace A cast. */
  owner: Persona;      // Super Admin
  hr: Persona;         // HR Manager
  manager: Persona;    // People Manager, Engineering
  employee: Persona;   // Employee, Engineering, reports to manager
  peer: Persona;       // Employee, Sales, no manager
  noperm: Persona;     // Custom role with zero permissions
  /** Workspace B cast — for isolation checks. */
  outsider: Persona;   // HR Manager in workspace B only
  anon: Client;        // no token
  roles: Map<string, string>;
  noAccessRoleId: string;
  /** Unique suffix for names that must be globally unique. */
  uniq: (base: string) => string;
}

let worldCounter = 0;
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

async function persona(
  key: string, run: string, workspaceId: string, departmentId: string, roleId: string,
  extra: { managerId?: string; jobTitle?: string } = {},
): Promise<Persona> {
  const email = `${key}.${run}@e2e.test`.toLowerCase();
  const user = await db.user.create({
    data: { email, status: 'ACTIVE', passwordHash, name: `${key} E2E` },
    select: { id: true },
  });
  const membership = await db.workspaceMembership.create({
    data: { userId: user.id, workspaceId, status: 'ACTIVE', isDefault: true },
    select: { id: true },
  });
  const employee = await db.employee.create({
    data: {
      workspaceId, userId: user.id, membershipId: membership.id, departmentId,
      firstName: key[0].toUpperCase() + key.slice(1), lastName: 'E2E', email, phone: '+1 555 0100',
      jobTitle: extra.jobTitle ?? key, location: 'HQ', startDate: new Date('2023-01-02'),
      status: 'ACTIVE', employmentType: 'FULL_TIME', managerId: extra.managerId ?? null,
    } as any,
    select: { id: true },
  });
  await db.roleAssignment.create({ data: { userId: user.id, roleId, workspaceId: null } });
  const token = tokenFor({ userId: user.id, email }, workspaceId);
  return { key, userId: user.id, email, employeeId: employee.id, departmentId, workspaceId, token, api: as(token) };
}

/** A fresh, isolated tenant world: two workspaces and a fixed cast of personas. */
export async function setupWorld(label = 'w'): Promise<World> {
  const run = `${label}${Date.now().toString(36)}${(worldCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`.toLowerCase();
  const roles = await systemRoles();
  const wsA = (await db.workspace.create({ data: { name: `E2E A ${run}`, slug: `a-${run}` } })).id;
  const wsB = (await db.workspace.create({ data: { name: `E2E B ${run}`, slug: `b-${run}` } })).id;
  const mkDept = async (ws: string, name: string) => (await db.department.create({ data: { workspaceId: ws, name } })).id;
  const dept = {
    engineering: await mkDept(wsA, 'Engineering'),
    sales: await mkDept(wsA, 'Sales'),
    hr: await mkDept(wsA, 'People'),
    other: await mkDept(wsB, 'Engineering'),
  };
  const noAccessRoleId = (await db.role.create({
    data: { name: `No Access ${run}`, kind: 'ORGANIZATION', description: 'E2E — holds no permissions', isSystem: false },
  })).id;

  const owner = await persona('owner', run, wsA, dept.engineering, roles.get(SUPER_ADMIN_ROLE_NAME)!);
  const hr = await persona('hr', run, wsA, dept.hr, roles.get('HR Manager')!);
  const manager = await persona('manager', run, wsA, dept.engineering, roles.get('People Manager')!);
  const employee = await persona('employee', run, wsA, dept.engineering, roles.get('Employee')!, { managerId: manager.employeeId });
  const peer = await persona('peer', run, wsA, dept.sales, roles.get('Employee')!);
  const noperm = await persona('noperm', run, wsA, dept.sales, noAccessRoleId);
  const outsider = await persona('outsider', run, wsB, dept.other, roles.get('HR Manager')!);

  return {
    run, wsA, wsB, dept, owner, hr, manager, employee, peer, noperm, outsider,
    anon: as(null), roles, noAccessRoleId,
    uniq: (base: string) => `${base} ${run}`,
  };
}

/** Clear the permission cache after changing grants directly in the DB. */
export async function resetPermissionCache(): Promise<void> {
  await db.effectivePermissionCache.deleteMany({});
}

/** Grant a role extra permissions directly (for focused tests). */
export async function grant(roleId: string, perms: Array<{ module: string; action: string; scope?: string }>): Promise<void> {
  for (const p of perms) {
    await db.permission.upsert({
      where: { roleId_module_action: { roleId, module: toModule(p.module), action: toUpper(p.action) } },
      update: { scope: toUpper(p.scope ?? 'all'), effect: 'ALLOW' },
      create: { roleId, module: toModule(p.module), action: toUpper(p.action), scope: toUpper(p.scope ?? 'all') },
    });
  }
  await resetPermissionCache();
}

/** YYYY-MM-DD for today + n days (UTC). */
export function day(offset = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

/** Next weekday (Mon–Fri) at least `minOffset` days from today. */
export function weekday(minOffset = 1): string {
  for (let i = minOffset; i < minOffset + 10; i++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + i);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) return d.toISOString().slice(0, 10);
  }
  throw new Error('unreachable');
}

/** Unwrap `{ success, data }` with a helpful failure message. */
export function data<T = any>(r: ApiResult): T {
  if (r.status >= 400 || r.body?.success === false) {
    throw new Error(`Expected success, got ${r.status}: ${typeof r.body === 'string' ? r.body.slice(0, 300) : JSON.stringify(r.body).slice(0, 500)}`);
  }
  return (r.body?.data ?? r.body) as T;
}

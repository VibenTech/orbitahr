import jwt from 'jsonwebtoken';
import { describe, expect, it, mock } from 'bun:test';
import { createTenantAdministrator, findTenantAdministrator, resetTenantAdministratorPassword, issueTenantImpersonationToken } from '../src/services/tenantAdminService';
import type { PrismaClient } from '@prisma/tenant-client';

describe('tenant administrator operations', () => {
  it('rolls back administrator creation when the required bootstrap role is missing', async () => {
    const create = mock(async () => ({ id: 'user' }));
    const tx = { workspace: { findFirst: async () => ({ id: 'workspace' }) }, role: { findFirst: async () => null }, user: { create } };
    const db = { $transaction: async (work: (client: unknown) => Promise<unknown>) => work(tx) } as unknown as PrismaClient;
    await expect(createTenantAdministrator(db, { email: 'admin@example.test', name: 'Admin', passwordHash: 'hash' })).rejects.toThrow(/system role is missing/);
    expect(create).not.toHaveBeenCalled();
  });

  it('looks up the registry administrator with active, live workspace memberships', async () => {
    const findFirst = mock(async () => null);
    await findTenantAdministrator({ user: { findFirst } } as unknown as PrismaClient, ' owner@example.test ');
    const query = findFirst.mock.calls[0] as unknown as [any];
    expect(query[0].where).toEqual({ email: 'owner@example.test', status: 'ACTIVE', deletedAt: null });
    expect(query[0].select.memberships.where.workspace).toEqual({ deletedAt: null });
  });

  it('updates the password and revokes sessions and outstanding reset links in one transaction', async () => {
    const update = mock(async () => ({}));
    const sessions = mock(async () => ({}));
    const resets = mock(async () => ({}));
    const transaction = mock(async (operations: unknown[]) => Promise.all(operations));
    const db = { user: { update }, session: { deleteMany: sessions }, passwordResetToken: { deleteMany: resets }, $transaction: transaction } as unknown as PrismaClient;
    await resetTenantAdministratorPassword(db, 'designated-admin', 'new-hash');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]).toEqual([{ where: { id: 'designated-admin' }, data: { passwordHash: 'new-hash' } }]);
    expect(sessions.mock.calls[0]).toEqual([{ where: { userId: 'designated-admin' } }]);
    expect(resets.mock.calls[0]).toEqual([{ where: { userId: 'designated-admin' } }]);
  });
});


it('issues a signed, short-lived impersonation token for an active workspace', () => {
  const secret = 'test-only-secret-for-impersonation';
  const token = issueTenantImpersonationToken({ id: 'admin', email: 'owner@example.test', memberships: [{ workspaceId: 'active-workspace' }] }, 'acme', 'operator@example.test', secret);
  const payload = jwt.verify(token, secret) as jwt.JwtPayload;
  expect(payload.userId).toBe('admin');
  expect(payload.email).toBe('owner@example.test');
  expect(payload.tenantSlug).toBe('acme');
  expect(payload.workspaceId).toBe('active-workspace');
  expect(payload.isImpersonated).toBe(true);
  expect(payload.exp! - payload.iat!).toBe(900);
  expect(() => issueTenantImpersonationToken({ id: 'admin', email: 'owner@example.test', memberships: [] }, 'acme', 'operator@example.test', secret)).toThrow(/no active workspace/);
});

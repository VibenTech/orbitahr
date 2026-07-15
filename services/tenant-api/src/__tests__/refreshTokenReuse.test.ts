import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import { AuthService } from '../services/authService';

/* Regression test for H-14 — refresh-token rotation with reuse detection.
 *
 * The old model deleted a rotated token, so a replayed token looked identical
 * to garbage and the theft was invisible. Now tokens rotate within a family and
 * replaying an already-rotated token invalidates the whole family. */

const RUN = `rtreuse-${Date.now()}`;
const auth = new AuthService();

describe('refresh-token reuse detection', () => {
  let db: PrismaClient;
  let userId: string;
  let workspaceId: string;

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: { url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev' },
      },
    });
    workspaceId = (await db.workspace.create({ data: { name: 'RT WS', slug: `${RUN}-ws` } })).id;
    userId = (await db.user.create({
      data: { email: `${RUN}@t.local`, name: 'RT User', passwordHash: 'x', status: 'ACTIVE' },
    })).id;
    await db.workspaceMembership.create({
      data: { userId, workspaceId, status: 'ACTIVE', isDefault: true },
    });
  });

  afterAll(async () => {
    await db.session.deleteMany({ where: { userId } });
    await db.workspaceMembership.deleteMany({ where: { workspaceId } });
    await db.user.delete({ where: { id: userId } }).catch(() => null);
    await db.workspace.delete({ where: { id: workspaceId } }).catch(() => null);
    await db.$disconnect();
  });

  it('rotates legitimately, then detects replay of a rotated token and kills the family', async () => {
    // Login-equivalent: issue the first refresh token (new family).
    const t1 = await auth.createRefreshToken(userId, db);
    const familyBefore = await db.session.findMany({ where: { userId }, select: { familyId: true } });
    expect(familyBefore.length).toBe(1);
    const familyId = familyBefore[0]!.familyId;

    // Legitimate rotation: t1 → t2. t1's row is kept but marked rotated.
    const r1 = await auth.rotateRefreshToken(t1, db, RUN);
    const t2 = r1.rawRefreshToken;
    expect(t2).not.toBe(t1);

    const sessions = await db.session.findMany({ where: { familyId } });
    expect(sessions.length).toBe(2); // rotated t1 + active t2
    const rotatedCount = sessions.filter((s) => s.rotatedAt !== null).length;
    expect(rotatedCount).toBe(1);

    // t2 works (normal continued use) → t3.
    const r2 = await auth.rotateRefreshToken(t2, db, RUN);
    expect(r2.rawRefreshToken).not.toBe(t2);

    // Now REPLAY t1 (already rotated) — this is the theft signal.
    await expect(auth.rotateRefreshToken(t1, db, RUN)).rejects.toThrow(/reuse detected/i);

    // The whole family is gone — t2/t3 no longer work either.
    expect(await db.session.count({ where: { familyId } })).toBe(0);
    await expect(auth.rotateRefreshToken(r2.rawRefreshToken, db, RUN)).rejects.toThrow(/invalid refresh token/i);
  });

  it('a fresh login starts a new family and drops the old one', async () => {
    const tA = await auth.createRefreshToken(userId, db);
    const famA = (await db.session.findFirst({ where: { userId, token: { not: undefined } } }))!.familyId;

    const tB = await auth.createRefreshToken(userId, db); // fresh login again
    const all = await db.session.findMany({ where: { userId } });
    expect(all.length).toBe(1); // old family wiped
    expect(all[0]!.familyId).not.toBe(famA);

    // The previous login's token is dead.
    await expect(auth.rotateRefreshToken(tA, db, RUN)).rejects.toThrow(/invalid refresh token/i);

    // Logout kills the current family.
    await auth.revokeRefreshToken(tB, db);
    expect(await db.session.count({ where: { userId } })).toBe(0);
  });
});

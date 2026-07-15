import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import { CommunicationService } from '../services/communicationService';

/* Regression test for C-4: Message now carries a workspaceId, and chat reads
 * are scoped to it. Direct messages between two people in workspace B must not
 * be visible to — or deletable by — a session scoped to workspace A. */

const RUN = `msgiso-${Date.now()}`;
const svc = new CommunicationService();

describe('message workspace isolation', () => {
  let db: PrismaClient;
  let wsA: string;
  let wsB: string;
  let alice: string; // in workspace B
  let bob: string;   // in workspace B

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: { url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev' },
      },
    });
    wsA = (await db.workspace.create({ data: { name: 'Msg A', slug: `${RUN}-a` } })).id;
    wsB = (await db.workspace.create({ data: { name: 'Msg B', slug: `${RUN}-b` } })).id;
    alice = (await db.user.create({ data: { email: `${RUN}-alice@t.local`, name: 'Alice', passwordHash: 'x', status: 'ACTIVE' } })).id;
    bob = (await db.user.create({ data: { email: `${RUN}-bob@t.local`, name: 'Bob', passwordHash: 'x', status: 'ACTIVE' } })).id;
    for (const uid of [alice, bob]) {
      await db.workspaceMembership.create({ data: { userId: uid, workspaceId: wsB, status: 'ACTIVE', isDefault: true } });
    }
    // A direct message from Alice to Bob, in workspace B.
    await db.message.create({
      data: { workspaceId: wsB, senderId: alice, receiverId: bob, content: 'SECRET B-only' },
    });
  });

  afterAll(async () => {
    await db.message.deleteMany({ where: { workspaceId: { in: [wsA, wsB] } } });
    await db.workspaceMembership.deleteMany({ where: { workspaceId: { in: [wsA, wsB] } } });
    await db.user.deleteMany({ where: { id: { in: [alice, bob] } } });
    await db.workspace.deleteMany({ where: { id: { in: [wsA, wsB] } } });
    await db.$disconnect();
  });

  it('a session in workspace A cannot read the B-only thread', async () => {
    const asA = await svc.getDirectMessages(alice, bob, 1, 50, wsA, db);
    expect(asA.data.length).toBe(0);
    const asB = await svc.getDirectMessages(alice, bob, 1, 50, wsB, db);
    expect(asB.data.length).toBe(1);
  });

  it('a session in workspace A cannot delete the B-only thread', async () => {
    await svc.deleteDirectChat(alice, bob, wsA, db);
    // Still there — wrong workspace can't touch it.
    expect(await db.message.count({ where: { workspaceId: wsB } })).toBe(1);

    await svc.deleteDirectChat(alice, bob, wsB, db);
    expect(await db.message.count({ where: { workspaceId: wsB } })).toBe(0);
  });

  it('sendMessage rejects a recipient who is not in the sender workspace', async () => {
    // Bob is not a member of workspace A, so Alice (acting in A) cannot DM him.
    const res = await svc.sendMessage(
      { senderId: alice, workspaceId: wsA, receiverId: bob, content: 'hi from A' },
      db,
    );
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/recipient not found/i);
  });
});

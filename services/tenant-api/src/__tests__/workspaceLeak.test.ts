import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import type { Request, Response } from 'express';
import projectsRouter from '../routes/projects';
import tasksRouter from '../routes/tasks';
import spacesRouter from '../routes/spaces';

/* Regression test for the cross-workspace leak (audit C-2).
 *
 * All workspaces share one tenant DB, so `workspaceId` is the only boundary
 * between them. routes/{projects,tasks,spaces}.ts hand-roll their queries and
 * filtered on `deletedAt` only — so GET /api/projects returned every
 * workspace's rows, and every by-id route could read/mutate across workspaces.
 *
 * These call the real route handlers (skipping only the auth layer, which is a
 * separate router layer) with a req scoped to workspace A, against fixtures
 * that live in workspace B.
 */

const RUN = `wsleak-${Date.now()}`;

/** Pull a route handler out of an Express router by method + path. */
function handlerFor(router: any, method: string, path: string) {
  const layer = router.stack.find(
    (l: any) => l.route?.path === path && l.route?.methods?.[method],
  );
  if (!layer) throw new Error(`route not found: ${method.toUpperCase()} ${path}`);
  // Last handle in the chain is the actual async handler (after gates/validators).
  const handles = layer.route.stack;
  return handles[handles.length - 1].handle as (req: Request, res: Response) => Promise<void>;
}

function mockReqRes(db: PrismaClient, workspaceId: string, params: Record<string, string> = {}) {
  const req = {
    db,
    // The widest grant there is: only the workspace may keep these rows apart.
    user: {
      userId: 'u', workspaceId, employeeId: null, isSuperAdmin: false,
      permissions: ['projects:view', 'projects:edit', 'projects:delete'],
      detailedPermissions: ['view', 'edit', 'delete'].map((action) => ({ module: 'projects', action, scope: 'all' })),
    },
    userPermissions: [],
    params,
    query: {},
    body: {},
    headers: {},
  } as unknown as Request;

  const captured: { status: number; body: any } = { status: 200, body: null };
  const res = {
    json: (b: any) => { captured.body = b; return res; },
    status: (c: number) => { captured.status = c; return res; },
  } as unknown as Response;

  return { req, res, captured };
}

describe('cross-workspace leak (projects / tasks / spaces)', () => {
  let db: PrismaClient;
  let wsA: string; // the caller's workspace — empty
  let wsB: string; // the victim workspace — holds the fixtures
  let spaceB: string;
  let projectB: string;
  let taskB: string;

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev',
        },
      },
    });

    wsA = (await db.workspace.create({ data: { name: 'Leak A', slug: `${RUN}-a` } })).id;
    wsB = (await db.workspace.create({ data: { name: 'Leak B', slug: `${RUN}-b` } })).id;

    spaceB = (await db.space.create({
      data: { workspaceId: wsB, name: 'Victim Space' },
    })).id;
    projectB = (await db.project.create({
      data: {
        workspaceId: wsB,
        spaceId: spaceB,
        name: 'Victim Project',
        startDate: new Date('2026-01-01'),
      },
    })).id;
    taskB = (await db.task.create({
      data: { workspaceId: wsB, projectId: projectB, title: 'Victim Task' },
    })).id;
  });

  afterAll(async () => {
    await db.taskComment.deleteMany({ where: { task: { workspaceId: wsB } } });
    await db.task.deleteMany({ where: { workspaceId: { in: [wsA, wsB] } } });
    await db.projectMember.deleteMany({ where: { project: { workspaceId: wsB } } });
    await db.project.deleteMany({ where: { workspaceId: { in: [wsA, wsB] } } });
    await db.space.deleteMany({ where: { workspaceId: { in: [wsA, wsB] } } });
    await db.workspace.deleteMany({ where: { id: { in: [wsA, wsB] } } });
    await db.$disconnect();
  });

  it('LIST endpoints do not return another workspace rows', async () => {
    for (const [name, router] of [
      ['projects', projectsRouter],
      ['tasks', tasksRouter],
      ['spaces', spacesRouter],
    ] as const) {
      const { req, res, captured } = mockReqRes(db, wsA);
      await handlerFor(router, 'get', '/')(req, res);

      expect(captured.body?.success).toBe(true);
      // Workspace A is empty — every row returned would belong to workspace B.
      expect(`${name}:${captured.body.data.length}`).toBe(`${name}:0`);
    }
  });

  it('GET by id returns 404 for another workspace row', async () => {
    const cases = [
      [projectsRouter, projectB],
      [tasksRouter, taskB],
      [spacesRouter, spaceB],
    ] as const;

    for (const [router, id] of cases) {
      const { req, res, captured } = mockReqRes(db, wsA, { id });
      await handlerFor(router, 'get', '/:id')(req, res);
      expect(captured.status).toBe(404);
    }
  });

  it('DELETE returns 404 for another workspace row and leaves it intact', async () => {
    const cases = [
      [projectsRouter, projectB],
      [tasksRouter, taskB],
      [spacesRouter, spaceB],
    ] as const;

    for (const [router, id] of cases) {
      const { req, res, captured } = mockReqRes(db, wsA, { id });
      await handlerFor(router, 'delete', '/:id')(req, res);
      expect(captured.status).toBe(404);
    }

    // Nothing in workspace B was soft-deleted.
    expect((await db.project.findUnique({ where: { id: projectB } }))!.deletedAt).toBeNull();
    expect((await db.task.findUnique({ where: { id: taskB } }))!.deletedAt).toBeNull();
    expect((await db.space.findUnique({ where: { id: spaceB } }))!.deletedAt).toBeNull();
  });

  it('the owning workspace can still see and fetch its own rows', async () => {
    const { req, res, captured } = mockReqRes(db, wsB);
    await handlerFor(projectsRouter, 'get', '/')(req, res);
    expect(captured.body.data.some((p: any) => p.id === projectB)).toBe(true);

    const one = mockReqRes(db, wsB, { id: projectB });
    await handlerFor(projectsRouter, 'get', '/:id')(one.req, one.res);
    expect(one.captured.body.success).toBe(true);
    expect(one.captured.body.data.id).toBe(projectB);
  });
});

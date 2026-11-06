/**
 * Reusable CRUD contract for the many plain resources in tenant-api.
 * Every resource passed through crudContract() is checked for:
 *   create · validation (400 on empty body) · read · list · update · duplicate ·
 *   bulk archive/restore · delete · and cross-workspace isolation (a user in
 *   workspace B can neither see nor change workspace A's row).
 */
import { describe, it, expect } from 'bun:test';
import type { ApiResult, Persona, World } from './harness';
import { allRoutes } from '../../../../scripts/lib/routeCatalog';

const ROUTES = allRoutes();
const has = (method: string, path: string) => ROUTES.some((r) => r.method === method && r.path === path);

/** Pull the array out of a list response, whatever envelope it uses. */
export function rowsOf(r: ApiResult): any[] {
  const d = r.body?.data ?? r.body;
  if (Array.isArray(d)) return d;
  if (d && typeof d === 'object') {
    for (const k of ['items', 'rows', 'data', 'results', 'list']) if (Array.isArray(d[k])) return d[k];
    const firstArray = Object.values(d).find(Array.isArray);
    if (firstArray) return firstArray as any[];
  }
  return [];
}

export function idOf(r: ApiResult): string {
  const d = r.body?.data ?? r.body;
  const id = d?.id ?? d?.item?.id ?? d?.row?.id;
  if (!id) throw new Error(`No id in response ${r.status}: ${JSON.stringify(r.body).slice(0, 300)}`);
  return id;
}

export function ok(r: ApiResult, label = ''): void {
  expect(r.status, `${label} → ${r.status} ${JSON.stringify(r.body)?.slice(0, 400)}`).toBeLessThan(300);
}

export interface CrudSpec {
  name: string;
  /** e.g. '/api/departments' */
  base: string;
  /** Persona allowed to manage the resource (default: owner). */
  actor?: (w: World) => Persona;
  create: (w: World) => Record<string, unknown> | Promise<Record<string, unknown>>;
  update?: (w: World) => Record<string, unknown>;
  /** A field the update must visibly change, as read back from GET /:id. */
  updatedField?: [string, unknown | ((w: World) => unknown)];
  /** Field + value an empty create must complain about (400). Set false when an empty create is legitimately valid. */
  requiresBody?: boolean;
  updateMethod?: 'PATCH' | 'PUT';
  hasGetById?: boolean;
  hasDuplicate?: boolean;
  /** 'archive' when bulk supports archive/restore. */
  bulk?: 'archive' | 'delete' | false;
  /** Whether DELETE soft-deletes (GET → 404 afterwards). */
  hasDelete?: boolean;
  /** Soft delete remains addressable by ID, but is hidden from normal lists. */
  softDelete?: boolean;
  /** Tenant-wide catalog (shared by every workspace by design) — skips the isolation check. */
  tenantWide?: boolean;
}

export function crudContract(getWorld: () => World, spec: CrudSpec): void {
  // eslint-disable-next-line no-param-reassign
  const actor = (w: World) => (spec.actor ? spec.actor(w) : w.owner);
  // Supported operations are read from the route catalog unless overridden.
  const updateMethod = spec.updateMethod ?? (has('PATCH', `${spec.base}/:id`) ? 'PATCH' : 'PUT');
  const hasGet = spec.hasGetById ?? has('GET', `${spec.base}/:id`);
  spec = {
    ...spec,
    hasDuplicate: spec.hasDuplicate ?? has('POST', `${spec.base}/:id/duplicate`),
    hasDelete: spec.hasDelete ?? has('DELETE', `${spec.base}/:id`),
  };

  describe(`${spec.name} — CRUD contract (${spec.base})`, () => {
    let id: string;

    if (spec.requiresBody !== false) {
      it('rejects an empty create with 400', async () => {
        const w = getWorld();
        const r = await actor(w).api.post(spec.base, {});
        expect(r.status, JSON.stringify(r.body)).toBe(400);
      });
    }

    it('creates', async () => {
      const w = getWorld();
      const r = await actor(w).api.post(spec.base, await spec.create(w));
      ok(r, 'create');
      id = idOf(r);
    });

    if (hasGet) {
      it('reads it back by id', async () => {
        const r = await actor(getWorld()).api.get(`${spec.base}/${id}`);
        ok(r, 'get');
        expect((r.body?.data ?? r.body).id).toBe(id);
      });
      it('returns 404 for an unknown id', async () => {
        const r = await actor(getWorld()).api.get(`${spec.base}/does-not-exist-${Date.now()}`);
        expect(r.status).toBe(404);
      });
    }

    it('lists it', async () => {
      const r = await actor(getWorld()).api.get(spec.base);
      ok(r, 'list');
      expect(rowsOf(r).some((x) => x.id === id)).toBe(true);
    });

    if (spec.update) {
      it(`updates it (${updateMethod})`, async () => {
        const w = getWorld();
        const body = spec.update!(w);
        const r = updateMethod === 'PATCH'
          ? await actor(w).api.patch(`${spec.base}/${id}`, body)
          : await actor(w).api.put(`${spec.base}/${id}`, body);
        ok(r, 'update');
        if (spec.updatedField && hasGet) {
          const after = await actor(w).api.get(`${spec.base}/${id}`);
          const [field, expected] = spec.updatedField;
          const value = typeof expected === 'function' ? expected(w) : expected;
          expect((after.body?.data ?? after.body)[field]).toEqual(value);
        }
      });
    }

    (spec.tenantWide ? it.skip : it)('is invisible and immutable from another workspace', async () => {
      const w = getWorld();
      const list = await w.outsider.api.get(spec.base);
      expect(rowsOf(list).some((x) => x.id === id), 'leaks into workspace B list').toBe(false);
      if (hasGet) {
        const get = await w.outsider.api.get(`${spec.base}/${id}`);
        expect([403, 404], `GET from B → ${get.status}`).toContain(get.status);
      }
      if (spec.update) {
        const body = spec.update(w);
        const upd = updateMethod === 'PATCH'
          ? await w.outsider.api.patch(`${spec.base}/${id}`, body)
          : await w.outsider.api.put(`${spec.base}/${id}`, body);
        expect([403, 404], `${updateMethod} from B → ${upd.status} ${JSON.stringify(upd.body).slice(0, 200)}`).toContain(upd.status);
      }
      if (spec.hasDelete !== false) {
        const del = await w.outsider.api.del(`${spec.base}/${id}`);
        expect([403, 404], `DELETE from B → ${del.status}`).toContain(del.status);
        // still there for its owner
        const still = await actor(w).api.get(hasGet ? `${spec.base}/${id}` : spec.base);
        if (hasGet) expect(still.status).toBe(200);
        else expect(rowsOf(still).some((x) => x.id === id)).toBe(true);
      }
    });

    if (spec.hasDuplicate) {
      it('duplicates it', async () => {
        const r = await actor(getWorld()).api.post(`${spec.base}/${id}/duplicate`);
        ok(r, 'duplicate');
        expect(idOf(r)).not.toBe(id);
      });
    }

    if (spec.bulk === 'archive') {
      it('bulk archives and restores it', async () => {
        const w = getWorld();
        ok(await actor(w).api.post(`${spec.base}/bulk`, { ids: [id], action: 'archive' }), 'archive');
        ok(await actor(w).api.post(`${spec.base}/bulk`, { ids: [id], action: 'restore' }), 'restore');
      });
      it('rejects an unknown bulk action', async () => {
        const r = await actor(getWorld()).api.post(`${spec.base}/bulk`, { ids: [id], action: 'explode' });
        expect(r.status).toBe(400);
      });
    }

    if (spec.hasDelete !== false) {
      it('deletes it', async () => {
        const w = getWorld();
        ok(await actor(w).api.del(`${spec.base}/${id}`), 'delete');
        if (hasGet && !spec.softDelete) expect((await actor(w).api.get(`${spec.base}/${id}`)).status).toBe(404);
        const list = await actor(w).api.get(spec.base);
        expect(rowsOf(list).some((x) => x.id === id)).toBe(false);
      });
    }
  });
}

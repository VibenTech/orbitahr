/**
 * Static catalog of every tenant-api endpoint, read from the route files and
 * the mounts in services/tenant-api/src/app.ts.
 *
 * Shared by:
 *   - scripts/gen-module-docs.ts            (endpoint tables in docs/modules)
 *   - services/tenant-api/tests/e2e/         (gate coverage for every endpoint)
 *
 * It parses source rather than introspecting the Express router so it also
 * knows *which* permission a route requires, which the router stack can't tell
 * us (requirePermission returns an anonymous closure).
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dir, '../..');
const SRC = path.join(ROOT, 'services/tenant-api/src');

export type Gate =
  /** requirePermission('a') → perms ['a'], any=false; requireAnyPermission([...]) → any=true. */
  | { kind: 'permission'; perms: string[]; any: boolean }
  /** Authenticated, no module gate — open to every signed-in user or checked in the handler. */
  | { kind: 'signed-in' }
  | { kind: 'public' }
  | { kind: 'apply-secret' }
  | { kind: 'machine' }
  | { kind: 'device' };

export interface RouteEntry {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  /** Route file basename (services/tenant-api/src/routes/<file>.ts). */
  file: string;
  gate: Gate;
}

/** route file basename → mount prefixes */
function readMounts(): Map<string, string[]> {
  const app = fs.readFileSync(path.join(SRC, 'app.ts'), 'utf8');
  const importToFile = new Map<string, string>();
  for (const m of app.matchAll(/import\s+([\w\s{},]+?)\s+from\s+'\.\/routes\/([\w-]+)'/g)) {
    const names = m[1].replace(/[{}]/g, ' ').split(/[\s,]+/).filter(Boolean).filter((n) => n !== 'as');
    for (const n of names) importToFile.set(n, m[2]);
  }
  const mounts = new Map<string, string[]>();
  for (const m of app.matchAll(/app\.use\('(\/api[^']*)',\s*(\w+)\)/g)) {
    const file = importToFile.get(m[2]);
    if (!file) continue;
    const key = file === 'compliance' && m[2] !== 'complianceRoutes' ? `compliance#${m[2]}` : file;
    mounts.set(key, [...(mounts.get(key) ?? []), m[1]]);
  }
  return mounts;
}

function permissionGate(src: string): Gate | null {
  const single = [...src.matchAll(/requirePermission\('([^']+)'\)/g)].map((m) => m[1]);
  const anyLists = [...src.matchAll(/requireAnyPermission\(\[([^\]]*)\]\)/g)].map((m) =>
    m[1].replace(/['"\s]/g, '').split(',').filter(Boolean),
  );
  if (single.length) return { kind: 'permission', perms: single, any: false };
  if (anyLists.length) return { kind: 'permission', perms: anyLists[0], any: true };
  if (/requireJobBoardApplySecret/.test(src)) return { kind: 'apply-secret' };
  return null;
}

function parseRouteFile(file: string, prefix: string, fileGate: Gate | null): RouteEntry[] {
  let s = fs.readFileSync(path.join(SRC, 'routes', `${file}.ts`), 'utf8');
  const mod = s.match(/const MODULE\s*=\s*['"]([\w-]+)['"]/);
  if (mod) s = s.replaceAll('${MODULE}', mod[1]);
  s = s.replace(/requirePermission\(`([^`]+)`\)/g, "requirePermission('$1')");
  const starts = [...s.matchAll(/\b(?:router|\w+Router)\.(get|post|put|patch|delete)\(\s*['`]([^'`]*)['`]\s*,/g)];
  // Middleware arrays spread into a route (`...updateValidators`) — inline their
  // contents so a gate declared inside the array is seen.
  const spreadArrays = new Map<string, string>();
  // `[^;]` keeps each match inside one statement (a single-line array must not swallow the next one).
  const codeOnly = s.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of codeOnly.matchAll(/const (\w+)\s*(?::[^=;]+)?=\s*\[([^;]*?)\];/g)) spreadArrays.set(m[1], m[2]);
  const inlineSpreads = (src: string) => src.replace(/\.\.\.(\w+)/g, (all, name) => spreadArrays.get(name) ?? all);
  // A router-level `router.use(authenticateToken)` only covers routes declared after it.
  const useAuthAt = s.search(/router\.use\(\s*authenticateToken/);
  return starts.map((m, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].index! : s.length;
    const body = inlineSpreads(s.slice(m.index! + m[0].length, Math.min(end, m.index! + m[0].length + 1500)));
    const signedIn = /authenticateToken/.test(body) || (useAuthAt >= 0 && useAuthAt < m.index!);
    return {
      method: m[1].toUpperCase() as RouteEntry['method'],
      path: (prefix + m[2]).replace(/\/$/, '') || prefix,
      file,
      gate: permissionGate(body) ?? fileGate ?? (signedIn ? { kind: 'signed-in' } : { kind: 'public' }),
    };
  });
}

/** compliance.ts builds its sub-entity routers from one factory — expand it. */
function complianceCrud(prefix: string): RouteEntry[] {
  const g = (a: string): Gate => ({ kind: 'permission', perms: [`compliance:${a}`], any: false });
  const r = (method: RouteEntry['method'], p: string, a: string): RouteEntry => ({ method, path: p, file: 'compliance', gate: g(a) });
  return [
    r('GET', prefix, 'view'),
    r('GET', `${prefix}/:id`, 'view'),
    r('POST', prefix, 'create'),
    r('POST', `${prefix}/:id/duplicate`, 'create'),
    r('POST', `${prefix}/bulk`, 'edit'),
    r('PATCH', `${prefix}/:id`, 'edit'),
    r('PUT', `${prefix}/:id`, 'edit'),
    r('DELETE', `${prefix}/:id`, 'delete'),
  ];
}

let mountsCache: Map<string, string[]> | null = null;

/** Every endpoint defined in one route file, across all its mounts. */
export function routesForFile(file: string): RouteEntry[] {
  const mounts = (mountsCache ??= readMounts());
  if (file === 'compliance') {
    const base = mounts.get('compliance')?.[0] ?? '/api/compliance';
    const g = (a: string): Gate => ({ kind: 'permission', perms: [`compliance:${a}`], any: false });
    const rows: RouteEntry[] = [
      { method: 'GET', path: `${base}/overview`, file, gate: g('view') },
      { method: 'POST', path: `${base}/audit`, file, gate: g('create') },
      ...complianceCrud(base),
    ];
    for (const [key, prefixes] of mounts) {
      if (key.startsWith('compliance#')) for (const p of prefixes) rows.push(...complianceCrud(p));
    }
    return rows;
  }
  const prefixes = mounts.get(file);
  if (!prefixes) throw new Error(`Route file "${file}" is not mounted in app.ts`);
  const src = fs.readFileSync(path.join(SRC, 'routes', `${file}.ts`), 'utf8');
  const fileGate: Gate | null = /router\.use\(\s*requireInternalJobSecret/.test(src)
    ? { kind: 'machine' }
    : /deviceAuth/.test(src)
      ? { kind: 'device' }
      : null;
  return prefixes.flatMap((p) => parseRouteFile(file, p, fileGate));
}

/** Every mounted route file. */
export function mountedRouteFiles(): string[] {
  const mounts = (mountsCache ??= readMounts());
  return [...new Set([...mounts.keys()].map((k) => k.split('#')[0]))];
}

/** Every tenant-api endpoint. */
export function allRoutes(): RouteEntry[] {
  return mountedRouteFiles().flatMap(routesForFile);
}

/** Human-readable gate, as printed in docs/modules tables. */
export function describeGate(g: Gate): string {
  switch (g.kind) {
    case 'permission':
      return g.any
        ? `any of ${g.perms.map((p) => `\`${p}\``).join(', ')}`
        : g.perms.map((p) => `\`${p}\``).join(' + ');
    case 'signed-in': return 'Any signed-in user';
    case 'public': return 'Public';
    case 'apply-secret': return 'Public — job-board apply secret';
    case 'machine': return 'Machine — `X-Internal-Job-Secret`';
    case 'device': return 'Device — serial number + comm key';
  }
}

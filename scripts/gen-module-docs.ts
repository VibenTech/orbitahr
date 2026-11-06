/**
 * Regenerates the machine-derived sections of docs/modules/*.md:
 *
 *   <!-- BEGIN:endpoints <routeFile>[,<routeFile>…] --> … <!-- END:endpoints -->
 *     Endpoint table (method, path, required permission) read straight from
 *     services/tenant-api/src/routes/<routeFile>.ts and the mounts in app.ts.
 *
 *   <!-- BEGIN:defaults <module>[,<module>…] --> … <!-- END:defaults -->
 *     Default access each seeded system role gets, from buildSystemRoles()
 *     in packages/shared-types/src/rbacSeed.ts.
 *
 * Everything outside those markers is hand-written and left untouched.
 *
 *   bun run scripts/gen-module-docs.ts          # rewrite in place
 *   bun run scripts/gen-module-docs.ts --check  # exit 1 if docs are stale (CI)
 */
import fs from 'fs';
import path from 'path';
import { buildSystemRoles } from '../packages/shared-types/src/rbacSeed';

const ROOT = path.resolve(import.meta.dir, '..');
const SRC = path.join(ROOT, 'services/tenant-api/src');
const DOCS = path.join(ROOT, 'docs/modules');

type Row = { method: string; path: string; gate: string };

/** route file basename → mount prefixes, from app.ts */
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

function gateOf(handlerSrc: string): string {
  const parts: string[] = [];
  for (const m of handlerSrc.matchAll(/requirePermission\('([^']+)'\)/g)) parts.push(`\`${m[1]}\``);
  for (const m of handlerSrc.matchAll(/requireAnyPermission\(\[([^\]]*)\]\)/g)) {
    const keys = m[1].replace(/['"\s]/g, '').split(',').filter(Boolean).map((k) => `\`${k}\``);
    parts.push(`any of ${keys.join(', ')}`);
  }
  if (parts.length) return parts.join(' + ');
  if (/requireJobBoardApplySecret/.test(handlerSrc)) return 'Public — job-board apply secret';
  return '';
}

function parseRouteFile(file: string, prefix: string, fileGate: string): Row[] {
  let s = fs.readFileSync(path.join(SRC, 'routes', `${file}.ts`), 'utf8');
  const mod = s.match(/const MODULE\s*=\s*['"]([\w-]+)['"]/);
  if (mod) s = s.replaceAll('${MODULE}', mod[1]);
  s = s.replace(/requirePermission\(`([^`]+)`\)/g, "requirePermission('$1')");
  const starts = [...s.matchAll(/\b(?:router|\w+Router)\.(get|post|put|patch|delete)\(\s*['`]([^'`]*)['`]\s*,/g)];
  // A router-level `router.use(authenticateToken)` only covers routes declared after it.
  const useAuthAt = s.search(/router\.use\(\s*authenticateToken/);
  return starts.map((m, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].index! : s.length;
    const body = s.slice(m.index! + m[0].length, Math.min(end, m.index! + m[0].length + 1500));
    const signedIn = /authenticateToken/.test(body) || (useAuthAt >= 0 && useAuthAt < m.index!);
    return {
      method: m[1].toUpperCase(),
      path: (prefix + m[2]).replace(/\/$/, '') || prefix,
      gate: gateOf(body) || fileGate || (signedIn ? 'Any signed-in user' : 'Public'),
    };
  });
}

/** compliance.ts builds its sub-entity routers from one factory — expand it. */
function complianceCrud(prefix: string): Row[] {
  const g = (a: string) => `\`compliance:${a}\``;
  return [
    { method: 'GET', path: prefix, gate: g('view') },
    { method: 'GET', path: `${prefix}/:id`, gate: g('view') },
    { method: 'POST', path: prefix, gate: g('create') },
    { method: 'POST', path: `${prefix}/:id/duplicate`, gate: g('create') },
    { method: 'POST', path: `${prefix}/bulk`, gate: g('edit') },
    { method: 'PATCH', path: `${prefix}/:id`, gate: g('edit') },
    { method: 'PUT', path: `${prefix}/:id`, gate: g('edit') },
    { method: 'DELETE', path: `${prefix}/:id`, gate: g('delete') },
  ];
}

const mounts = readMounts();

function rowsFor(file: string): Row[] {
  if (file === 'compliance') {
    const base = mounts.get('compliance')?.[0] ?? '/api/compliance';
    const rows: Row[] = [
      { method: 'GET', path: `${base}/overview`, gate: '`compliance:view`' },
      { method: 'POST', path: `${base}/audit`, gate: '`compliance:create`' },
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
  // Routes with no permission middleware are either public, signed-in with the
  // access rule enforced in the controller/service (documented in prose), or
  // machine-authenticated for the whole file.
  const fallback = /router\.use\(\s*requireInternalJobSecret/.test(src)
    ? 'Machine — `X-Internal-Job-Secret`'
    : /deviceAuth/.test(src)
      ? 'Device — serial number + comm key'
      : '';
  return prefixes.flatMap((p) => parseRouteFile(file, p, fallback));
}

function endpointsTable(files: string[]): string {
  const rows = files.flatMap(rowsFor);
  const out = ['| Method | Path | Required permission |', '|---|---|---|'];
  for (const r of rows) out.push(`| ${r.method} | \`${r.path}\` | ${r.gate} |`);
  return out.join('\n');
}

const ACTION_ORDER = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'import'];
function defaultsTable(modules: string[]): string {
  const roles = buildSystemRoles();
  const out = ['| Module | ' + roles.map((r) => r.name).join(' | ') + ' |', '|---|' + roles.map(() => '---').join('|') + '|'];
  for (const mod of modules) {
    const cells = roles.map((role) => {
      const grants = role.permissions
        .filter((p) => p.module === mod)
        .sort((a, b) => ACTION_ORDER.indexOf(a.action) - ACTION_ORDER.indexOf(b.action));
      if (!grants.length) return '—';
      const byScope = new Map<string, string[]>();
      for (const g of grants) byScope.set(g.scope, [...(byScope.get(g.scope) ?? []), g.action]);
      return [...byScope].map(([scope, actions]) => `${actions.join(', ')} (${scope})`).join('; ');
    });
    out.push(`| \`${mod}\` | ${cells.join(' | ')} |`);
  }
  out.push('', '_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._');
  return out.join('\n');
}

const check = process.argv.includes('--check');
let stale = 0;
for (const f of fs.readdirSync(DOCS).filter((n) => n.endsWith('.md')).sort()) {
  const p = path.join(DOCS, f);
  const before = fs.readFileSync(p, 'utf8');
  const after = before
    .replace(/(<!-- BEGIN:endpoints ([^>]+?) -->)[\s\S]*?(<!-- END:endpoints -->)/g, (_m, open, list, close) =>
      `${open}\n${endpointsTable(list.split(',').map((x: string) => x.trim()))}\n${close}`)
    .replace(/(<!-- BEGIN:defaults ([^>]+?) -->)[\s\S]*?(<!-- END:defaults -->)/g, (_m, open, list, close) =>
      `${open}\n${defaultsTable(list.split(',').map((x: string) => x.trim()))}\n${close}`);
  if (after !== before) {
    stale++;
    if (!check) fs.writeFileSync(p, after);
    console.log(`${check ? 'stale' : 'updated'}: docs/modules/${f}`);
  }
}
if (check && stale) process.exit(1);
console.log(stale ? `${stale} file(s) ${check ? 'stale' : 'regenerated'}` : 'docs/modules up to date');

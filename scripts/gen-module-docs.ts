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
const DOCS = path.join(ROOT, 'docs/modules');

import { routesForFile, describeGate } from './lib/routeCatalog';

function endpointsTable(files: string[]): string {
  const rows = files.flatMap(routesForFile);
  const out = ['| Method | Path | Required permission |', '|---|---|---|'];
  for (const r of rows) out.push(`| ${r.method} | \`${r.path}\` | ${describeGate(r.gate)} |`);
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

import { readdirSync } from 'node:fs';

const integrationOnly = new Set([
  'fieldEnforcementRealDB.test.ts',
  'fieldPolicyLoader.test.ts',
  'messageWorkspaceIsolation.test.ts',
  'refreshTokenReuse.test.ts',
  'rowScopeIdor.test.ts',
  'workspaceLeak.test.ts',
  'workspaceService.test.ts',
]);
const directory = 'services/tenant-api/src/__tests__';
const files = readdirSync(directory)
  .filter((file) => file.endsWith('.test.ts') && !integrationOnly.has(file))
  .map((file) => `${directory}/${file}`);
const result = Bun.spawnSync(['bun', 'test', ...files], { stdout: 'inherit', stderr: 'inherit' });
process.exit(result.exitCode ?? 1);

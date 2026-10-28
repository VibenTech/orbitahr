/** Credentials are URL components, even when generated locally. */
export function buildTenantDatabaseUrl(user: string, password: string, database: string): string {
  const host = process.env['TENANT_DB_HOST'] ?? 'tenant-db';
  const port = process.env['TENANT_DB_PORT'] ?? '5432';
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
}

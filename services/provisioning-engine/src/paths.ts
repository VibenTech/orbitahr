import path from 'path';

/** Monorepo root, both locally and in the Docker image (/workspace). */
const REPO_ROOT = path.resolve(__dirname, '../../..');

/**
 * Folder for tenant secrets files. Always absolute: the path is saved on the
 * tenant and read by other services, which run from their own folders.
 */
export function resolveSecretsDir(value = process.env['SECRETS_DIR']): string {
  return path.resolve(REPO_ROOT, value?.trim() || '/run/secrets/tenants');
}

/** Tenant Prisma schema used for migrations. An empty value means "not set". */
export function resolveTenantSchemaPath(value = process.env['PRISMA_TENANT_SCHEMA_PATH']): string {
  return path.resolve(REPO_ROOT, value?.trim() || 'packages/prisma-tenant/schema.prisma');
}

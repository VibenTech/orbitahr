import { masterPrisma } from './masterPrisma';

/**
 * Fetch enabled features from the master tenant record already available to tenant-api.
 * Returns empty array on failure (graceful degradation).
 */
export async function fetchTenantFeatures(tenantSlug: string): Promise<string[]> {
  try {
    const tenant = await masterPrisma.tenant.findUnique({
      where: { slug: tenantSlug },
      select: { features: true, deletedAt: true },
    });
    return tenant && !tenant.deletedAt ? tenant.features : [];
  } catch (error) {
    console.warn(`[platformApi] Error fetching features for ${tenantSlug}:`, error instanceof Error ? error.message : error);
    return [];
  }
}

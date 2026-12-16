import { PLAN_WORKSPACE_LIMITS } from '@orbitahr/shared-types';
import { masterPrisma } from './masterPrisma';

export interface TenantPlan {
  features: string[];
  /** Null when the plan couldn't be read. */
  maxWorkspaces: number | null;
}

/**
 * What the company's plan includes, from the master tenant record.
 * Returns no features on failure (graceful degradation).
 */
export async function fetchTenantPlan(tenantSlug: string): Promise<TenantPlan> {
  try {
    const tenant = await masterPrisma.tenant.findUnique({
      where: { slug: tenantSlug },
      select: { features: true, plan: true, deletedAt: true },
    });
    if (tenant && !tenant.deletedAt) {
      return { features: tenant.features, maxWorkspaces: PLAN_WORKSPACE_LIMITS[tenant.plan] };
    }
  } catch (error) {
    console.warn(`[platformApi] Error fetching the plan for ${tenantSlug}:`, error instanceof Error ? error.message : error);
  }
  return { features: [], maxWorkspaces: null };
}

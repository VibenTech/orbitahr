/**
 * Platform API client for tenant-api to fetch master-DB data (tenant features).
 * Uses internal service-to-service communication (no auth required on internal network).
 */
import { config } from '../config/server';

interface TenantFeaturesResponse {
  success: boolean;
  data?: {
    features: string[];
  };
  message?: string;
}

/**
 * Fetch enabled features for a tenant from the master DB via platform-api.
 * Returns empty array on failure (graceful degradation).
 */
export async function fetchTenantFeatures(tenantSlug: string): Promise<string[]> {
  try {
    const url = `${config.platformApiUrl}/api/tenants/${tenantSlug}/features`;
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(3000), // 3s timeout
    });

    if (!response.ok) {
      console.warn(`[platformApi] Failed to fetch features for ${tenantSlug}: ${response.status}`);
      return [];
    }

    const json = (await response.json()) as TenantFeaturesResponse;
    return json.data?.features ?? [];
  } catch (error) {
    console.warn(`[platformApi] Error fetching features for ${tenantSlug}:`, error instanceof Error ? error.message : error);
    return [];
  }
}

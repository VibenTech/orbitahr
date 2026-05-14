import { cookies, headers } from 'next/headers'
import { tenantSlugFromHostname } from '@/lib/tenant-slug-from-hostname'

/**
 * Resolves tenant slug the same way the BFF sets `x-tenant-slug` for tenant-api:
 * derived from subdomain on the host, otherwise the {@code tenant_slug} cookie (e.g. local dev).
 */
export async function getTenantSlugForRequest(): Promise<string | null> {
  const h = await headers()
  const forwardedHost = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const hostname = forwardedHost.split(':')[0] ?? ''

  const fromHost = tenantSlugFromHostname(hostname)
  if (fromHost) return fromHost

  const c = await cookies()
  return c.get('tenant_slug')?.value ?? null
}

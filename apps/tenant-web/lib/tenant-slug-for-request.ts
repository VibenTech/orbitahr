import { cookies, headers } from 'next/headers'

/**
 * Resolves tenant slug the same way the BFF sets `x-tenant-slug` for tenant-api:
 * subdomain when host has ≥3 labels, otherwise the `tenant_slug` cookie (e.g. local dev).
 */
export async function getTenantSlugForRequest(): Promise<string | null> {
  const h = await headers()
  const forwardedHost = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const hostname = forwardedHost.split(':')[0] ?? ''
  const labels = hostname.split('.')
  if (labels.length >= 3 && labels[0]) return labels[0]

  const c = await cookies()
  return c.get('tenant_slug')?.value ?? null
}

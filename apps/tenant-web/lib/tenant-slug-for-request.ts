import { cookies, headers } from 'next/headers'
import { tenantSlugFromHostname } from '@/lib/tenant-slug-from-hostname'

/** Valid tenant slug: lowercase alphanumeric and hyphens, 3–63 characters. */
const SLUG_RE = /^[a-z0-9-]{3,63}$/

/**
 * Resolves tenant slug the same way the BFF sets `x-tenant-slug` for tenant-api:
 * derived from subdomain on the host, otherwise the {@code tenant_slug} cookie (e.g. local dev).
 *
 * If the slug from the cookie fails validation it is ignored and null is returned,
 * preventing a malformed value from being forwarded as `X-Tenant-Slug`.
 */
export async function getTenantSlugForRequest(): Promise<string | null> {
  const h = await headers()
  const forwardedHost = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const hostname = forwardedHost.split(':')[0] ?? ''

  const fromHost = tenantSlugFromHostname(hostname)
  if (fromHost) return fromHost

  const c = await cookies()
  const cookieSlug = c.get('tenant_slug')?.value ?? null

  if (cookieSlug !== null && !SLUG_RE.test(cookieSlug)) {
    console.warn('[tenant-slug] Cookie "tenant_slug" failed validation — ignoring:', cookieSlug)
    return null
  }

  return cookieSlug
}

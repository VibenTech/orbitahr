/**
 * Turn a tenant slug into a short display label (hyphens/underscores → words).
 */
export function formatTenantSlugForDisplay(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

/** First hostname label when the host looks like `slug.parent.tld`. */
export function getTenantSlugFromHostname(hostname: string): string | null {
  const labels = hostname.split('.')
  if (labels.length >= 3 && labels[0]) return labels[0]
  return null
}

/**
 * Workspace label: resolved slug (same source as `x-tenant-slug`), then subdomain slug,
 * then optional company name from the API, then WorkSyncPro on plain local hosts.
 */
export function getTenantDisplayName(
  hostname: string,
  companyName?: string | null,
  resolvedSlug?: string | null,
): string {
  if (resolvedSlug?.trim()) return formatTenantSlugForDisplay(resolvedSlug.trim())

  const fromHost = getTenantSlugFromHostname(hostname)
  if (fromHost) return formatTenantSlugForDisplay(fromHost)

  const trimmed = companyName?.trim()
  if (trimmed) return trimmed

  return 'WorkSyncPro'
}

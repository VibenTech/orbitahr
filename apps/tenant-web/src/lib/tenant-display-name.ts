/**
 * Turn a tenant slug into a short display label (hyphens/underscores → words).
 */
export function formatTenantSlugForDisplay(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

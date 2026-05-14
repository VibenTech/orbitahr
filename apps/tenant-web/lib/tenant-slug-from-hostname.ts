/** Slug regex aligned with provisioning / subdomain rules (RFC-ish label). */
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

/**
 * Derives tenant slug from the public hostname only (cookie handled elsewhere).
 * - Strips a leading {@code www.} segment when ≥4 labels remain after strip.
 * - Requires ≥3 labels after stripping {@code www} (e.g. tenant.example.com).
 */
export function tenantSlugFromHostname(hostnameRaw: string): string | null {
  const hostname = hostnameRaw.split(':')[0]?.toLowerCase() ?? '';
  if (!hostname) return null;

  const labelsRaw = hostname.split('.').filter(Boolean);
  let labels = labelsRaw;

  if (labels.length >= 4 && labels[0] === 'www') {
    labels = labels.slice(1);
  }

  if (labels.length < 3) return null;

  const first = labels[0];
  if (!first || !SLUG_RE.test(first)) return null;
  return first;
}

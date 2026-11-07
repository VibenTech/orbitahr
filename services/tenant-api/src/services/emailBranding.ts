import { DEFAULT_EMAIL_LOGO_URL, isAllowedEmailImageUrl } from '@orbitahr/shared-types';
import { masterPrisma } from '../lib/masterPrisma';

/**
 * Logo for tenant notification emails. It's the platform-wide email logo chosen in
 * Admin → Email Templates → Brand logo (PlatformSettings.emailLogoUrl in the master DB),
 * falling back to the bundled OrbitaHR logo. Cached briefly because it is read on every send.
 */
const CACHE_MS = 60_000;
let cached: { value: string; at: number } | null = null;

export async function getEmailLogoUrl(): Promise<string> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  let value = DEFAULT_EMAIL_LOGO_URL;
  try {
    const row = await masterPrisma.platformSettings.findUnique({ where: { id: 'default' }, select: { emailLogoUrl: true } });
    if (row?.emailLogoUrl && isAllowedEmailImageUrl(row.emailLogoUrl)) value = row.emailLogoUrl;
  } catch {
    // Never block an email on the logo lookup.
  }
  cached = { value, at: Date.now() };
  return value;
}

export function resetEmailLogoCache() { cached = null; }

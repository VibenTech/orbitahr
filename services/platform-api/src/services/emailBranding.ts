import { DEFAULT_EMAIL_LOGO_URL, isAllowedEmailImageUrl } from '@orbitahr/shared-types';
import { masterPrisma } from '../db';

/**
 * The logo used in every branded email, chosen in Admin → Email Templates → Brand logo.
 * Cached briefly because it is read on every send.
 */
const CACHE_MS = 60_000;
let cached: { value: string | null; at: number } | null = null;

export async function getConfiguredEmailLogoUrl(): Promise<string | null> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  let row: { emailLogoUrl: string | null } | null = null;
  try {
    row = await masterPrisma.platformSettings.findUnique({ where: { id: 'default' }, select: { emailLogoUrl: true } });
  } catch {
    row = null; // never block an email on the logo lookup — fall back to the default logo
  }
  const value = row?.emailLogoUrl && isAllowedEmailImageUrl(row.emailLogoUrl) ? row.emailLogoUrl : null;
  cached = { value, at: Date.now() };
  return value;
}

/** The logo URL to put in an email right now (custom logo or the bundled default). */
export async function getEmailLogoUrl(): Promise<string> {
  return (await getConfiguredEmailLogoUrl()) ?? DEFAULT_EMAIL_LOGO_URL;
}

export async function setEmailLogoUrl(logoUrl: string | null): Promise<string | null> {
  await masterPrisma.platformSettings.upsert({
    where: { id: 'default' },
    update: { emailLogoUrl: logoUrl },
    create: { id: 'default', emailLogoUrl: logoUrl },
  });
  cached = { value: logoUrl, at: Date.now() };
  return logoUrl;
}

export function resetEmailBrandingCache() { cached = null; }

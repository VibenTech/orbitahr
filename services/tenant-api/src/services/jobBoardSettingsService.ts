import type { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

export type JobBoardSettingsRow = {
  id: string;
  applicationSecretHash: string | null;
  applicationSecretIssuedAt: Date | null;
  applySecretPrefix: string | null;
  allowedCorsOrigins: string[];
  createdAt: Date;
  updatedAt: Date;
};

const SETTINGS_ID = 'default' as const;

/** Upper bound on Career API CORS allowlist size per tenant */
export const JOB_BOARD_CORS_ORIGINS_MAX = 32;

function generateApplySecretPlain(): string {
  const suffix = crypto.randomBytes(27).toString('base64url');
  return `wjb_${suffix}`;
}

/**
 * Normalize one browser origin (scheme + host [:port]). Rejects paths, credentials, wildcards.
 */
export function validateJobBoardCorsOrigin(raw: string): string | null {
  const s = raw.trim();
  if (!s || s.length > 200) return null;
  try {
    const u = new URL(s);
    if (u.username || u.password) return null;
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    if (u.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(u.hostname)) return null;
    if (u.pathname !== '/' && u.pathname !== '') return null;
    if (u.search || u.hash) return null;
    return u.origin;
  } catch {
    return null;
  }
}

/** Validates + dedupes origins from API body */
export function normalizeJobBoardCorsOrigins(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    throw new Error('origins must be an array');
  }
  if (raw.length > JOB_BOARD_CORS_ORIGINS_MAX) {
    throw new Error(`At most ${JOB_BOARD_CORS_ORIGINS_MAX} origins allowed`);
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') {
      throw new Error('Each origin must be a string');
    }
    const normalized = validateJobBoardCorsOrigin(item);
    if (!normalized) {
      throw new Error(`Invalid origin: ${item}`);
    }
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

export class JobBoardSettingsService {
  async getOrCreate(db: PrismaClient): Promise<JobBoardSettingsRow> {
    return (db as any).jobBoardSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID },
      update: {},
    });
  }

  async updateAllowedCorsOrigins(db: PrismaClient, origins: string[]): Promise<JobBoardSettingsRow> {
    return (db as any).jobBoardSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, allowedCorsOrigins: origins },
      update: { allowedCorsOrigins: origins },
    });
  }

  /** Returns one-time plaintext secret for HR — store server-side only. */
  async rotateApplySecret(db: PrismaClient): Promise<{ plain: string; preview: JobBoardSettingsRow }> {
    const plain = generateApplySecretPlain();
    const hash = await bcrypt.hash(plain, 12);
    const prefix = `${plain.slice(0, Math.min(12, plain.length))}…`;

    const row = await (db as any).jobBoardSettings.upsert({
      where: { id: SETTINGS_ID },
      create: {
        id: SETTINGS_ID,
        applicationSecretHash: hash,
        applicationSecretIssuedAt: new Date(),
        applySecretPrefix: prefix,
      },
      update: {
        applicationSecretHash: hash,
        applicationSecretIssuedAt: new Date(),
        applySecretPrefix: prefix,
      },
    });

    return { plain, preview: row };
  }
}

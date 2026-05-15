import type { PrismaClient } from '@prisma/tenant-client';

type JobBoardSettings = {
  id: string;
  applicationSecretHash: string | null;
  applicationSecretIssuedAt: Date | null;
  applySecretPrefix: string | null;
  createdAt: Date;
  updatedAt: Date;
};
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const SETTINGS_ID = 'default' as const;

function generateApplySecretPlain(): string {
  const suffix = crypto.randomBytes(27).toString('base64url');
  return `wjb_${suffix}`;
}

export class JobBoardSettingsService {
  async getOrCreate(db: PrismaClient): Promise<JobBoardSettings> {
    return (db as any).jobBoardSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID },
      update: {},
    });
  }

  /** Returns one-time plaintext secret for HR — store server-side only. */
  async rotateApplySecret(db: PrismaClient): Promise<{ plain: string; preview: JobBoardSettings }> {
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

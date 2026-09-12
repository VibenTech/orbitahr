import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/** Retry serialization conflicts so read/modify/write operations cannot lose concurrent changes. */
export async function serializableTransaction<T>(
  db: PrismaClient,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(work, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (attempt >= 2 || typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'P2034') {
        throw error;
      }
    }
  }
}

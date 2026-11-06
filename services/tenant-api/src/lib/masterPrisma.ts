import { PrismaClient as MasterPrismaClient } from '@prisma/master-client';

/** Shared platform database client. Kept outside app.ts so tenant services can
 * read platform data without importing the Express app and its route graph. */
export const masterPrisma = new MasterPrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});

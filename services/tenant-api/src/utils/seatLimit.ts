import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { seatsInUse } from '@orbitahr/shared-middleware';
import { getDb } from './getDb';
import { errorResponse } from './response';

/**
 * Runs `work` and keeps it only if the company stays within its plan's user
 * limit; otherwise everything `work` wrote is rolled back. Wrap anything that can
 * add a current employee or bring one back: a hire, a copy, a restore, a status change.
 *
 * Don't start background work (notifications, emails) inside `work`: it would use a
 * transaction that has closed, and go out even when the change is refused.
 *
 * `work` gets a transaction that behaves like the normal client, so services that
 * open their own `$transaction` can be called with it. Changes that don't use a
 * new seat always pass, even when the company is already over its limit.
 */
export async function withSeatLimit<T>(
  db: PrismaClient,
  maxUsers: number,
  work: (db: PrismaClient) => Promise<T>,
): Promise<T> {
  return db.$transaction(
    async (tx) => {
      // One at a time per company, so two people can't both take the last seat.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('orbitahr:seats'))`;
      const client: PrismaClient = new Proxy(tx as PrismaClient, {
        get: (target, key) =>
          key === '$transaction'
            ? (arg: ((inner: PrismaClient) => unknown) | Promise<unknown>[]) =>
                typeof arg === 'function' ? arg(client) : Promise.all(arg)
            : Reflect.get(target, key),
      });
      const before = await seatsInUse(tx);
      const result = await work(client);
      const after = await seatsInUse(tx);
      if (after > before && after > maxUsers) {
        throw Object.assign(
          new Error(`Your plan allows ${maxUsers} people and all places are taken. Archive or offboard someone who has left, or contact your administrator to raise the limit.`),
          { statusCode: 403, code: 'USER_LIMIT_REACHED' },
        );
      }
      return result;
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}

/** withSeatLimit for the company making this request. */
export const withinSeats = <T>(req: Request, work: (db: PrismaClient) => Promise<T>): Promise<T> =>
  withSeatLimit(getDb(req), req.tenant!.maxUsers, work);

/** Answers a refused seat; returns false for any other error. */
export function sendSeatLimitError(res: Response, err: unknown): boolean {
  if ((err as { code?: string } | null)?.code !== 'USER_LIMIT_REACHED') return false;
  res.status(403).json({ ...errorResponse((err as Error).message), code: 'USER_LIMIT_REACHED' });
  return true;
}

import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient, type Prisma } from '@prisma/master-client';
export const database = new PrismaClient({ datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } } });
export const cmsTransactionContext = new AsyncLocalStorage<Prisma.TransactionClient>();
/** Existing CMS handlers participate in the outer governance transaction. */
export const masterPrisma = new Proxy(database, {
    get(client, key) {
        const transaction = cmsTransactionContext.getStore();
        if (transaction && key === '$transaction')
            return (callback: (tx: Prisma.TransactionClient) => unknown) => callback(transaction);
        const target = transaction ?? client;
        const value = Reflect.get(target, key, target);
        return typeof value === 'function' ? value.bind(target) : value;
    },
}) as PrismaClient;

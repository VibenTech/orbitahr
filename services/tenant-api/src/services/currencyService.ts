import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';
import { seedCurrencies } from '../utils/currencies';

export interface UpdateCurrencyData {
  isEnabled?: boolean;
  isDefault?: boolean;
}

export class CurrencyService {
  /**
   * List currencies for the tenant. If the table is empty (e.g. a tenant
   * created before this feature whose migration seed somehow didn't run),
   * lazily seed the canonical list so the UI is never empty.
   */
  async list(enabledOnly: boolean, db: PrismaClient): Promise<ApiResponse<unknown>> {
    let count = await db.currency.count();
    if (count === 0) {
      await seedCurrencies(db);
    }

    const currencies = await db.currency.findMany({
      where: enabledOnly ? { isEnabled: true } : undefined,
      orderBy: [{ isDefault: 'desc' }, { isEnabled: 'desc' }, { code: 'asc' }],
    });

    return { success: true, message: 'Currencies retrieved successfully', data: currencies };
  }

  async update(id: string, data: UpdateCurrencyData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const currency = await db.currency.findUnique({ where: { id } });
    if (!currency) {
      return { success: false, message: 'Currency not found' };
    }

    // Setting a currency as the company default
    if (data.isDefault === true) {
      const updated = await db.$transaction(async (tx) => {
        await tx.currency.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
        // The default currency is always enabled.
        return tx.currency.update({
          where: { id },
          data: { isDefault: true, isEnabled: true },
        });
      });
      return { success: true, message: 'Default currency updated', data: updated };
    }

    // Toggling enable/disable
    if (typeof data.isEnabled === 'boolean') {
      if (data.isEnabled === false && currency.isDefault) {
        return { success: false, message: 'Cannot disable the default currency. Set another currency as default first.' };
      }
      const updated = await db.currency.update({
        where: { id },
        data: { isEnabled: data.isEnabled },
      });
      return { success: true, message: 'Currency updated', data: updated };
    }

    return { success: true, message: 'No changes applied', data: currency };
  }
}

export const currencyService = new CurrencyService();

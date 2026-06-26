import type { PrismaClient } from '@prisma/tenant-client';

/**
 * Canonical list of currencies seeded into every tenant DB.
 *
 * IMPORTANT: keep this list in sync with the SQL seed in
 * `packages/prisma-tenant/migrations/20260626120000_add_currency_table_and_user_fk/migration.sql`.
 * The migration is the authoritative seed for existing & new tenants; this runtime
 * seeder (used by the demo seed + provisioning) is a belt-and-suspenders, idempotent copy.
 */
export interface CurrencySeed {
  code: string;
  name: string;
  symbol: string;
}

/** The default currency every tenant starts with (enabled + default). */
export const DEFAULT_CURRENCY_CODE = 'USD';

export const CURRENCY_SEED: CurrencySeed[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: '﷼' },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'د.ك' },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: '.د.ب' },
  { code: 'OMR', name: 'Omani Rial', symbol: '﷼' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
];

/**
 * Idempotently ensures every tenant DB has the canonical currency list.
 * USD is enabled + default; all others are created disabled so the company
 * can opt into the ones it uses. Re-running never changes admin selections.
 */
export async function seedCurrencies(db: PrismaClient): Promise<void> {
  for (const currency of CURRENCY_SEED) {
    const isDefault = currency.code === DEFAULT_CURRENCY_CODE;
    await db.currency.upsert({
      where: { code: currency.code },
      update: { name: currency.name, symbol: currency.symbol },
      create: {
        code: currency.code,
        name: currency.name,
        symbol: currency.symbol,
        isEnabled: isDefault,
        isDefault,
      },
    });
  }
}

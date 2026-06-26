-- CreateTable
CREATE TABLE IF NOT EXISTS "currencies" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "currencies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "currencies_code_key" ON "currencies"("code");

-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "currencyId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "users_currencyId_idx" ON "users"("currencyId");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_currencyId_fkey'
    ) THEN
        ALTER TABLE "users"
            ADD CONSTRAINT "users_currencyId_fkey"
            FOREIGN KEY ("currencyId") REFERENCES "currencies"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Seed default currency list (idempotent). USD is enabled + default by default.
INSERT INTO "currencies" ("id", "code", "name", "symbol", "isEnabled", "isDefault", "updatedAt") VALUES
    ('00000000-0000-4000-8000-000000000001', 'USD', 'US Dollar',            '$',    true,  true,  CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000002', 'EUR', 'Euro',                 '€',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000003', 'GBP', 'British Pound',        '£',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000004', 'PKR', 'Pakistani Rupee',      '₨',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000005', 'INR', 'Indian Rupee',         '₹',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000006', 'AED', 'UAE Dirham',           'د.إ',  false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000007', 'SAR', 'Saudi Riyal',          '﷼',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000008', 'CAD', 'Canadian Dollar',      'C$',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000009', 'AUD', 'Australian Dollar',    'A$',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000010', 'JPY', 'Japanese Yen',         '¥',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000011', 'CNY', 'Chinese Yuan',         '¥',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000012', 'CHF', 'Swiss Franc',          'CHF',  false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000013', 'SGD', 'Singapore Dollar',     'S$',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000014', 'HKD', 'Hong Kong Dollar',     'HK$',  false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000015', 'NZD', 'New Zealand Dollar',   'NZ$',  false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000016', 'ZAR', 'South African Rand',   'R',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000017', 'BRL', 'Brazilian Real',       'R$',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000018', 'MXN', 'Mexican Peso',         '$',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000019', 'SEK', 'Swedish Krona',        'kr',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000020', 'NOK', 'Norwegian Krone',      'kr',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000021', 'DKK', 'Danish Krone',         'kr',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000022', 'TRY', 'Turkish Lira',         '₺',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000023', 'MYR', 'Malaysian Ringgit',    'RM',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000024', 'IDR', 'Indonesian Rupiah',    'Rp',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000025', 'THB', 'Thai Baht',            '฿',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000026', 'PHP', 'Philippine Peso',      '₱',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000027', 'BDT', 'Bangladeshi Taka',     '৳',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000028', 'LKR', 'Sri Lankan Rupee',     'Rs',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000029', 'EGP', 'Egyptian Pound',       'E£',   false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000030', 'NGN', 'Nigerian Naira',       '₦',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000031', 'KES', 'Kenyan Shilling',      'KSh',  false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000032', 'QAR', 'Qatari Riyal',         '﷼',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000033', 'KWD', 'Kuwaiti Dinar',        'د.ك',  false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000034', 'BHD', 'Bahraini Dinar',       '.د.ب', false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000035', 'OMR', 'Omani Rial',           '﷼',    false, false, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000036', 'PLN', 'Polish Zloty',         'zł',   false, false, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

-- Backfill existing users' currencyId from their currency code where a match exists.
UPDATE "users" u
SET "currencyId" = c."id"
FROM "currencies" c
WHERE c."code" = u."currency" AND u."currencyId" IS NULL;

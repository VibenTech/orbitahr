import type { PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Country service — seeded, read-only tenant-global lookup data.
──────────────────────────────────────────────────────────────────── */

export interface CountryRow {
  id: string;
  code: string;
  name: string;
  phoneCode: string;
}

export class CountryService {
  async list(db: PrismaClient): Promise<CountryRow[]> {
    const countries = await db.country.findMany({
      orderBy: { name: 'asc' },
    });
    return countries.map((c) => ({ id: c.id, code: c.code, name: c.name, phoneCode: c.phoneCode }));
  }
}

export const countryService = new CountryService();

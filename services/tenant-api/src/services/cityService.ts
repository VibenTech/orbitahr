import type { PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   City service — seeded, read-only tenant-global lookup data.
──────────────────────────────────────────────────────────────────── */

export interface CityRow {
  id: string;
  name: string;
  countryId: string;
  countryCode: string;
}

export class CityService {
  async list(db: PrismaClient, filters: { countryId?: string } = {}): Promise<CityRow[]> {
    const cities = await db.city.findMany({
      where: filters.countryId ? { countryId: filters.countryId } : undefined,
      include: { country: { select: { code: true } } },
      orderBy: { name: 'asc' },
    });
    return cities.map((c) => ({ id: c.id, name: c.name, countryId: c.countryId, countryCode: c.country.code }));
  }
}

export const cityService = new CityService();

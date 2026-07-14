import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import { loadFieldMap } from '../utils/fieldPolicyLoader';
import { FIELD_POLICY_REGISTRY, fallbackFieldMap } from '../utils/fieldPolicyMaps';
import { seedFieldPolicies } from '../../scripts/seedFieldPolicies';

/**
 * Task 4 groundwork verification: the field_policies loader reads the DB table
 * and falls back to the hardcoded registry, and the seed keeps the two at
 * parity. The parameterized block iterates every wired module so a future field
 * added to the registry without a matching DB row (or vice-versa) surfaces here.
 */
describe('Field policy loader + field_policies table', () => {
  let db: PrismaClient;

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: { url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev' },
      },
    });
    // Start from a clean slate so the "no rows → fallback" case is deterministic.
    await (db as any).fieldPolicy.deleteMany({});
  });

  afterAll(async () => {
    // Leave the table seeded to parity (its intended resting state).
    await seedFieldPolicies(db).catch(() => null);
    await db.$disconnect();
  });

  it('falls back to the hardcoded map when the module has no rows', async () => {
    const map = await loadFieldMap('payroll', 'read', db);
    expect(map).toEqual(fallbackFieldMap('payroll', 'read'));
  });

  it('returns an empty map for a module with no field-level enforcement', async () => {
    const map = await loadFieldMap('leave', 'read', db);
    expect(map).toEqual({});
  });

  it('reads wire keys from the DB once seeded (parity with the registry)', async () => {
    await seedFieldPolicies(db);
    const read = await loadFieldMap('employee', 'read', db);
    const write = await loadFieldMap('employee', 'write', db);
    expect(read).toEqual(FIELD_POLICY_REGISTRY.employee.read);
    expect(write).toEqual(FIELD_POLICY_REGISTRY.employee.write);
  });

  it('lets a DB row override the hardcoded wire keys', async () => {
    await seedFieldPolicies(db);
    await (db as any).fieldPolicy.update({
      where: { module_field: { module: 'payroll', field: 'period' } },
      data: { readKeys: ['periodLabel'] },
    });
    const read = await loadFieldMap('payroll', 'read', db);
    expect(read.period).toEqual(['periodLabel']);
    // Restore parity for other tests / resting state.
    await seedFieldPolicies(db);
  });

  it('removes a field from enforcement when its direction keys are emptied', async () => {
    await seedFieldPolicies(db);
    await (db as any).fieldPolicy.update({
      where: { module_field: { module: 'benefits', field: 'premium' } },
      data: { readKeys: [] },
    });
    const read = await loadFieldMap('benefits', 'read', db);
    expect(read.premium).toBeUndefined();
    await seedFieldPolicies(db);
  });

  // Parameterized: every wired module round-trips through the DB at parity.
  for (const moduleId of Object.keys(FIELD_POLICY_REGISTRY)) {
    it(`keeps ${moduleId} read+write maps at parity between registry and DB`, async () => {
      await seedFieldPolicies(db);
      const read = await loadFieldMap(moduleId, 'read', db);
      const write = await loadFieldMap(moduleId, 'write', db);
      expect(read).toEqual(FIELD_POLICY_REGISTRY[moduleId].read);
      expect(write).toEqual(FIELD_POLICY_REGISTRY[moduleId].write);
    });
  }
});

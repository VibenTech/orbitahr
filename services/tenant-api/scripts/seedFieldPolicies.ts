/**
 * Seed the `field_policies` table to parity with the hardcoded field maps
 * (fieldPolicyMaps.ts / FIELD_POLICY_REGISTRY). Idempotent — upserts one row
 * per (module, field), so it's safe to re-run.
 *
 * Usage (against a specific tenant DB):
 *   DATABASE_URL=postgres://... bun run scripts/seedFieldPolicies.ts
 *
 * In production, field_policies starts empty and every controller uses the
 * hardcoded fallback, so seeding is optional-but-recommended parity setup;
 * running it changes no behavior (the loader returns the same maps either way).
 */
import { PrismaClient } from '@prisma/tenant-client';
import { FIELD_POLICY_REGISTRY } from '../src/utils/fieldPolicyMaps';

export async function seedFieldPolicies(db: PrismaClient): Promise<{ upserted: number }> {
  let upserted = 0;
  for (const [module, policy] of Object.entries(FIELD_POLICY_REGISTRY)) {
    const fields = new Set<string>([...Object.keys(policy.read), ...Object.keys(policy.write)]);
    for (const field of fields) {
      const readKeys = policy.read[field] ?? [];
      const writeKeys = policy.write[field] ?? [];
      await (db as any).fieldPolicy.upsert({
        where: { module_field: { module, field } },
        create: { module, field, readKeys, writeKeys },
        update: { readKeys, writeKeys },
      });
      upserted += 1;
    }
  }
  return { upserted };
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }
  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    const { upserted } = await seedFieldPolicies(db);
    console.log(`✔ field_policies seeded to parity — ${upserted} rows upserted`);
  } finally {
    await db.$disconnect();
  }
}

// Run only when invoked directly, not when imported by a test.
if (import.meta.main) {
  void main();
}

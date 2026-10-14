import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const repoRoot = join(import.meta.dir, "..", "..", "..");

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), "utf8");
}

describe("workspace owner employee provisioning", () => {
  it("creates and links a minimal owner employee for new tenants", () => {
    const provision = read("services/provisioning-engine/src/provision.ts");

    expect(provision).toContain("Workspace Owners");
    expect(provision).toContain("membershipId: ownerMembership.id");
    expect(provision).toContain("userId: adminUser.id");
    expect(provision).toContain("phone: 'Not provided'");
    expect(provision).toContain("location: 'Not provided'");
  });

  it("ships an idempotent migration for existing tenant databases", () => {
    const migration = read(
      "packages/prisma-tenant/migrations/20261014000000_backfill_workspace_owner_employees/migration.sql",
    );

    expect(migration).toContain('INSERT INTO "Department"');
    expect(migration).toContain('INSERT INTO "Employee"');
    expect(migration).toContain('"membershipId"');
    expect(migration).toContain('ON CONFLICT');
    expect(migration).toContain("'Workspace Owners'");
  });
});

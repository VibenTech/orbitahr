import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const sourceRoot = join(import.meta.dir, "..");

function read(relativePath: string): string {
  return readFileSync(join(sourceRoot, relativePath), "utf8");
}

describe("workspace owner controls", () => {
  it("links both Help controls directly to support email", () => {
    const topbar = read("components/shell/topbar.tsx");
    const links = topbar.match(/href="mailto:support@orbitahr\.app"/g) ?? [];

    expect(links).toHaveLength(2);
    expect(topbar).toContain('aria-label="Contact support"');
  });

  it("does not query attendance when the signed-in user has no employee profile", () => {
    const punchCard = read("features/attendance/live-punch-card.tsx");

    expect(punchCard).toContain("const user = useUser();");
    expect(punchCard).toContain("const canPunch = hasTimeClock && !!user?.employeeId;");
    expect(punchCard).toMatch(/enabled:\s*canPunch\s*,/);
    expect(punchCard).toContain("if (!canPunch) return null;");
  });
});

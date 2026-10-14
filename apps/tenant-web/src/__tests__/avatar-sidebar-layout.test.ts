import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const sourceRoot = join(import.meta.dir, "..");
const avatarSource = readFileSync(join(sourceRoot, "components/ui/avatar.tsx"), "utf8");
const sidebarSource = readFileSync(join(sourceRoot, "components/shell/sidebar.tsx"), "utf8");

describe("avatar status layout", () => {
  it("keeps the avatar root overflow visible and clips its content inside", () => {
    expect(avatarSource).toContain(
      '"relative flex shrink-0 overflow-visible rounded-full ring-2 ring-card"',
    );
    expect(avatarSource).toMatch(
      /<span className="absolute inset-0 overflow-hidden rounded-full">[\s\S]*?<AvatarPrimitive\.Image[\s\S]*?<AvatarPrimitive\.Fallback/,
    );
  });
});

describe("sidebar navigation layout", () => {
  it("reserves separate space for labels, badges, and favorite controls", () => {
    expect(sidebarSource).toContain(
      '<div className="group/link flex items-center gap-1">',
    );
    expect(sidebarSource).toContain(
      '"flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all"',
    );
    expect(sidebarSource).toContain(
      '<span className="min-w-0 flex-1 truncate text-left">{item.label}</span>',
    );
    expect(sidebarSource).toMatch(
      /<Badge[\s\S]*?className="shrink-0"[\s\S]*?>\s*\{item\.badge\}/,
    );
    expect(sidebarSource).toContain(
      '"flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-0 transition-opacity group-hover/link:opacity-100"',
    );
    expect(sidebarSource).not.toContain(
      '"absolute right-1.5 flex h-6 w-6 items-center justify-center',
    );
  });
});

import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const sourceRoot = join(import.meta.dir, "..");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.[jt]sx?$/.test(entry) ? [path] : [];
  });
}

describe("TanStack Query architecture", () => {
  it("does not perform API or service requests inside useEffect", () => {
    const violations: string[] = [];

    for (const file of sourceFiles(sourceRoot)) {
      const source = readFileSync(file, "utf8");
      const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);

      const visit = (node: ts.Node): void => {
        if (ts.isCallExpression(node)) {
          const callee = node.expression.getText(tree);
          if (callee === "useEffect" || callee.endsWith(".useEffect")) {
            const effect = node.getText(tree);
            const callsRemoteData = /\b(?:apiRequest|fetch)\s*\(/.test(effect)
              || /\b\w+Api\.\w+\s*\(/.test(effect)
              || /\b\w+Service\.\w+\s*\(/.test(effect);
            if (callsRemoteData) violations.push(file.slice(sourceRoot.length + 1));
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(tree);
    }

    expect(violations).toEqual([]);
  });
});

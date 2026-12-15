/**
 * Forms and row menus are generic: they turn an entity name into an API path.
 * Nothing type-checks that path, so a missing route only showed up as
 * "Route not found" after a click. Compare them with the real routes instead.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";
import { allRoutes } from "../../../../../scripts/lib/routeCatalog";
import { DUPLICABLE_ENTITIES, NOT_ARCHIVABLE_ENTITIES } from "../orbita/row-action-support";

const SRC = join(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const routes = allRoutes();
const has = (method: string, path: string) => routes.some((r) => r.method === method && r.path === path);
const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

const servicePath = new Map<string, string>();
for (const m of read("services/crud.ts").matchAll(/export const (\w+) = createCrudService<[^>]+>\("([^"]+)"/g)) {
  servicePath.set(m[1], `/api/${kebab(m[2])}`);
}
/** entity → API base path; null when the entity has a hand-written service. */
const entityPath = new Map<string, string | null>();
for (const m of read("services/crud-dispatcher.ts").matchAll(/^\s+"?([\w/-]+)"?: \{ service: (\w+)/gm)) {
  entityPath.set(m[1], servicePath.get(m[2]) ?? null);
}

const rowEntities = new Set<string>();
const editEntities = new Set<string>();
for (const file of new Glob("features/**/*.tsx").scanSync(SRC)) {
  const text = read(file);
  for (const m of text.matchAll(/<EntityRowActions([\s\S]*?)\/>/g)) {
    const entity = m[1].match(/entity="([^"]+)"/)?.[1];
    if (!entity) continue;
    rowEntities.add(entity);
    if (/editActionId/.test(m[1])) editEntities.add(entity);
  }
  for (const m of text.matchAll(/openEditSheet\("[^"]+",[^,]+, ?"([^"]+)"/g)) editEntities.add(m[1]);
}

/** Entities in the list whose route is missing. Hand-written services are skipped. */
const missing = (entities: Iterable<string>, method: string, suffix = "") =>
  [...entities].filter((e) => {
    if (!entityPath.has(e)) return true;
    const base = entityPath.get(e);
    return base !== null && !has(method, `${base}${suffix}`);
  });

describe("generic forms and row menus reach a real route", () => {
  test("the sources were parsed", () => {
    expect(entityPath.size).toBeGreaterThan(30);
    expect(rowEntities.size).toBeGreaterThan(20);
  });

  test("every create form can save", () => {
    const forms = [...read("lib/orbita/action-registry.ts").matchAll(/\{ entity: "([^"]+)", mode: "create" \}/g)].map((m) => m[1]);
    expect(forms.length).toBeGreaterThan(30);
    expect(missing(forms, "POST")).toEqual([]);
  });

  test("every edit form can load and save its record", () => {
    expect(missing(editEntities, "GET", "/:id")).toEqual([]);
    expect(missing(editEntities, "PATCH", "/:id")).toEqual([]);
  });

  test("Archive and Duplicate are only offered where they work", () => {
    expect(missing([...rowEntities].filter((e) => !NOT_ARCHIVABLE_ENTITIES.has(e)), "PATCH", "/:id")).toEqual([]);
    expect(missing([...rowEntities].filter((e) => DUPLICABLE_ENTITIES.has(e)), "POST", "/:id/duplicate")).toEqual([]);
  });
});

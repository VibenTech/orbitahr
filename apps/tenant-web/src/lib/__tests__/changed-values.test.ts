import { describe, expect, test } from "bun:test";
import { changedValues } from "../changed-values";

const numbers = new Set(["amount"]);

describe("edit forms save only what changed", () => {
  test("untouched fields are left out, so an empty amount never becomes 0", () => {
    const loaded = { name: "Basic", amount: "", tags: ["a"] };
    expect(changedValues(loaded, { ...loaded, tags: ["a"] }, numbers)).toEqual({});
    expect(changedValues(loaded, { ...loaded, name: "Base" }, numbers)).toEqual({ name: "Base" });
  });

  test("a cleared number is null, cleared text is empty", () => {
    expect(changedValues({ name: "x", amount: 5 }, { name: "", amount: "" }, numbers)).toEqual({ name: "", amount: null });
  });

  test("a typed zero is kept", () => {
    expect(changedValues({ amount: "" }, { amount: 0 }, numbers)).toEqual({ amount: 0 });
  });
});

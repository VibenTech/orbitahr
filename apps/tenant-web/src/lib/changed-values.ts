/**
 * What an edit form should save: only the fields that differ from the record it
 * loaded. Sending the rest would write form defaults over values the record
 * left empty (a blank amount became 0). A cleared number is sent as null.
 */
export function changedValues(
  loaded: Record<string, unknown>,
  current: Record<string, unknown>,
  numberFields: ReadonlySet<string>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(current)) {
    if (JSON.stringify(value) === JSON.stringify(loaded[name])) continue;
    out[name] = value === "" && numberFields.has(name) ? null : value;
  }
  return out;
}

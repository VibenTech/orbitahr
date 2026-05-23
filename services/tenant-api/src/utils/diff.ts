/**
 * Computes a shallow diff between two objects.
 * Returns only the keys that have changed, with their old and new values.
 */
export function getDiff(oldObj: Record<string, any>, newObj: Record<string, any>) {
  const diff: { old: Record<string, any>; new: Record<string, any> } = {
    old: {},
    new: {},
  };

  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  for (const key of allKeys) {
    const oldVal = oldObj[key];
    const newVal = newObj[key];

    // Skip internal fields
    if (['password', 'passwordHash', 'updatedAt', 'createdAt'].includes(key)) continue;

    // Compare values (handles basic types and Dates)
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      diff.old[key] = oldVal;
      diff.new[key] = newVal;
    }
  }

  return Object.keys(diff.new).length > 0 ? diff : null;
}

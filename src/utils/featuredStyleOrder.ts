// Preserve the user's existing order while appending newly available styles.
// Ignore removed IDs, malformed values and duplicates from older saved lists.
export function reconcileFeaturedStyleOrder<T extends { id: string }>(pool: T[], saved: unknown): T[] {
  const byId = new Map(pool.map(style => [style.id, style]));
  const result: T[] = [];
  const seen = new Set<string>();
  for (const id of Array.isArray(saved) ? saved : []) {
    if (typeof id !== 'string' || seen.has(id)) continue;
    const style = byId.get(id);
    if (!style) continue;
    seen.add(id);
    result.push(style);
  }
  for (const style of pool) {
    if (!seen.has(style.id)) {
      seen.add(style.id);
      result.push(style);
    }
  }
  return result;
}

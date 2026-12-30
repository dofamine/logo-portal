export function getUniquePageItems<T extends { id: string }>(
  loaded: readonly T[],
  page: readonly T[],
): T[] {
  const ids = new Set(loaded.map(({ id }) => id));
  return page.filter(({ id }) => {
    if (ids.has(id)) return false;
    ids.add(id);
    return true;
  });
}

import type { Field, Row, Sort, SortRule } from "./types.js";
import { sortRules, toSort } from "./sorting.js";

export interface Group<T> {
  key: string;
  value: unknown;
  rows: Row<T>[];
}

export type Entry<T> =
  | { kind: "row"; row: Row<T>; group?: Group<T> }
  | { kind: "group"; group: Group<T>; collapsed: boolean };

/** Sort by the grouped column first. An existing sort on it sets the direction. */
export function groupedSort(sort: Sort, key: string): Sort {
  const rules = sortRules(sort);
  const own: SortRule = rules.find((rule) => rule.key === key) ?? {
    key,
    direction: "asc",
  };
  return toSort([own, ...rules.filter((rule) => rule.key !== key)]);
}

export function groupRows<T>(
  rows: readonly Row<T>[],
  field: Field<T>,
): Group<T>[] {
  const groups = new Map<string, Group<T>>();
  for (const row of rows) {
    const value = field.read(row.data);
    const key = String(value ?? "");
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, value, rows: [row] });
  }
  return [...groups.values()];
}

/**
 * What pagination counts: every row of an open group, or one entry for a
 * collapsed group.
 */
export function groupEntries<T>(
  groups: readonly Group<T>[],
  collapsed: readonly string[],
): Entry<T>[] {
  const closed = new Set(collapsed);
  return groups.flatMap((group): Entry<T>[] =>
    closed.has(group.key)
      ? [{ kind: "group", group, collapsed: true }]
      : group.rows.map((row) => ({ kind: "row", row, group })),
  );
}

/** Put a header above each open group. A page that starts mid-group gets one. */
export function withHeaders<T>(entries: readonly Entry<T>[]): Entry<T>[] {
  let current: Group<T> | undefined;
  return entries.flatMap((entry): Entry<T>[] => {
    if (entry.kind === "group" || !entry.group || entry.group === current)
      return [entry];
    current = entry.group;
    return [{ kind: "group", group: current, collapsed: false }, entry];
  });
}

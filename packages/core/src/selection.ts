import type { Id, Row } from "./types.js";

export type Checked = "none" | "some" | "all";

/** Summarize the selection of a set of rows for a tri-state checkbox. */
export function selectionStatus<T>(
  rows: readonly Row<T>[],
  selected: ReadonlySet<Id>,
  allowed: (row: T) => boolean = () => true,
): { status: Checked; selectable: number } {
  let selectable = 0;
  let checked = 0;
  for (const row of rows) {
    if (!allowed(row.data)) continue;
    selectable++;
    if (selected.has(row.id)) checked++;
  }
  return {
    selectable,
    status: !checked ? "none" : checked === selectable ? "all" : "some",
  };
}

export const mergeIds = (list: readonly Id[], ids: readonly Id[]) => [
  ...new Set([...list, ...ids]),
];

export function removeIds(list: readonly Id[], ids: readonly Id[]) {
  const removed = new Set(ids);
  return list.filter((id) => !removed.has(id));
}

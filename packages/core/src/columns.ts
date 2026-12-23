import type { State } from "./types.js";

type Pin = "left" | "right" | undefined;

/** Put every id in the saved order. Unknown ids are dropped, new ids go last. */
export function orderColumns(ids: readonly string[], order: readonly string[]) {
  const known = new Set(ids);
  return [...new Set([...order.filter((id) => known.has(id)), ...ids])];
}

/** Visible columns in display order, with pinned columns at their edges. */
export function arrangeColumns<C extends { id: string; pinned?: Pin }>(
  columns: readonly C[],
  { hidden, order, pins }: Pick<State<never>, "hidden" | "order" | "pins">,
) {
  const index = new Map(columns.map((column) => [column.id, column]));
  const groups = {
    left: [] as C[],
    center: [] as C[],
    right: [] as C[],
  };
  const resolved = new Map<string, Pin>();
  for (const id of orderColumns([...index.keys()], order)) {
    if (hidden.includes(id)) continue;
    const column = index.get(id)!;
    const pin = (pins[id] ?? column.pinned) || undefined;
    resolved.set(id, pin);
    groups[pin ?? "center"].push(column);
  }
  const arranged = [...groups.left, ...groups.center, ...groups.right];
  return {
    columns: arranged,
    pins: arranged.map((column) => resolved.get(column.id)),
  };
}

import type { State } from "./types.js";

export function initial<T>(size = 10): State<T> {
  return freeze({
    page: 1,
    size,
    search: "",
    sort: null,
    filters: [],
    join: "and",
    selected: [],
    expanded: [],
    collapsed: [],
    hidden: [],
    order: [],
    widths: {},
    pins: {},
    editing: null,
    changes: [],
    revision: 0,
  });
}

export function freeze<T>(s: State<T>) {
  if (s.sort?.secondary) {
    for (const rule of s.sort.secondary) Object.freeze(rule);
    Object.freeze(s.sort.secondary);
  }
  for (const item of [...s.filters, ...s.changes]) Object.freeze(item);
  for (const { value } of s.filters)
    if (Array.isArray(value)) Object.freeze(value);
  for (const [, patch] of s.changes) Object.freeze(patch);
  for (const v of Object.values(s))
    if (typeof v === "object" && v) Object.freeze(v);
  return Object.freeze(s);
}

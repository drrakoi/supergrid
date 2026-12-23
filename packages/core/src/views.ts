import type { State } from "./types.js";

/** The parts of a table's state that a saved view restores. */
export type View = Pick<
  State<never>,
  | "sort"
  | "order"
  | "hidden"
  | "widths"
  | "filters"
  | "join"
  | "groupBy"
  | "search"
  | "size"
  | "pins"
>;
export type NamedView = { name: string; view: Partial<View> };

export function captureView<T>(state: State<T>): View {
  const { sort, order, hidden, widths, pins } = state;
  const { filters, join, groupBy, search, size } = state;
  return {
    sort,
    order,
    hidden,
    widths,
    pins,
    filters,
    join,
    groupBy,
    search,
    size,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isRule = (value: unknown) =>
  isRecord(value) && typeof value.key === "string";
const isKeys = (value: unknown) =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const checks: Record<keyof View, (value: unknown) => boolean> = {
  sort: (value) =>
    value === null ||
    (isRecord(value) &&
      isRule(value) &&
      (value.secondary === undefined ||
        (Array.isArray(value.secondary) && value.secondary.every(isRule)))),
  order: isKeys,
  hidden: isKeys,
  widths: (value) =>
    isRecord(value) && Object.values(value).every(Number.isFinite),
  filters: (value) =>
    Array.isArray(value) &&
    value.every((item) => isRule(item) && typeof item.operator === "string"),
  join: (value) => value === "and" || value === "or",
  groupBy: (value) => value === null || typeof value === "string",
  search: (value) => typeof value === "string",
  size: (value) => Number.isInteger(value) && Number(value) > 0,
  pins: (value) =>
    isRecord(value) &&
    Object.values(value).every(
      (pin) => pin === "left" || pin === "right" || pin === false,
    ),
};

/** Read stored views. Fields that no longer have the right shape are dropped. */
export function parseViews(text: string | null): NamedView[] {
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((item): NamedView[] => {
    if (!isRecord(item) || typeof item.name !== "string") return [];
    if (!isRecord(item.view)) return [];
    const valid = Object.entries(item.view).filter(
      ([key, value]) =>
        Object.hasOwn(checks, key) && checks[key as keyof View](value),
    );
    return [{ name: item.name, view: Object.fromEntries(valid) }];
  });
}

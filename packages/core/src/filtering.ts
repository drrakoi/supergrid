import type { Field, FilterRule, Operator, Query, Row } from "./types.js";

const pad = (n: number, length = 2) => String(n).padStart(length, "0");

/**
 * Calendar day as yyyy-mm-dd. Plain dates stay as written. Timestamps use local
 * time, which matches how cells display them.
 */
export function calendarDay(value: unknown) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
    return value;
  const date =
    value instanceof Date
      ? value
      : new Date(typeof value === "number" ? value : String(value));
  if (Number.isNaN(+date)) return undefined;
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const isEmpty = (value: unknown) =>
  value == null || value === "" || (Array.isArray(value) && !value.length);

/** Whether a rule still needs a value. Incomplete rules never remove rows. */
export function isIncomplete({ operator, value }: FilterRule) {
  if (operator === "empty" || operator === "notEmpty") return false;
  if (operator === "between")
    return !Array.isArray(value) || value.every(isEmpty);
  return isEmpty(value);
}

/** Negative, zero or positive, or undefined when the values cannot be ordered. */
function order(actual: unknown, expected: unknown, kind: Field<never>["kind"]) {
  if (isEmpty(actual) || isEmpty(expected)) return undefined;
  if (kind === "date") {
    const a = calendarDay(actual);
    const b = calendarDay(expected);
    if (a === undefined || b === undefined) return undefined;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  const delta = Number(actual) - Number(expected);
  return Number.isNaN(delta) ? undefined : delta;
}

function same(actual: unknown, expected: unknown, kind: Field<never>["kind"]) {
  if (kind) {
    const delta = order(actual, expected, kind);
    if (delta !== undefined) return delta === 0;
  }
  return String(actual ?? "") === String(expected);
}

/** Whether a value passes the operator of a filter. */
export function matches(
  actual: unknown,
  operator: Operator,
  expected: unknown,
  kind: Field<never>["kind"],
): boolean {
  const values = Array.isArray(actual) ? actual : [actual];
  const compared = (test: (delta: number) => boolean) => {
    const delta = order(actual, expected, kind);
    return delta !== undefined && test(delta);
  };

  switch (operator) {
    case "empty":
      return isEmpty(actual);
    case "notEmpty":
      return !isEmpty(actual);
    case "contains":
      return String(actual ?? "")
        .toLowerCase()
        .includes(String(expected).toLowerCase());
    case "notContains":
      return !matches(actual, "contains", expected, kind);
    case "gt":
      return compared((delta) => delta > 0);
    case "gte":
      return compared((delta) => delta >= 0);
    case "lt":
      return compared((delta) => delta < 0);
    case "lte":
      return compared((delta) => delta <= 0);
    case "between": {
      const [from, to] = expected as readonly unknown[];
      return (
        (isEmpty(from) || matches(actual, "gte", from, kind)) &&
        (isEmpty(to) || matches(actual, "lte", to, kind))
      );
    }
    case "in": {
      const options = Array.isArray(expected) ? expected : [expected];
      return values.some((value) =>
        options.some((option) => same(value, option, kind)),
      );
    }
    case "notIn":
      return !matches(actual, "in", expected, kind);
    case "not":
      return !values.some((value) => same(value, expected, kind));
    default:
      return values.some((value) => same(value, expected, kind));
  }
}

type FilterQuery = Pick<Query, "search" | "filters" | "join">;

export function filterRows<T>(
  rows: readonly Row<T>[],
  fields: ReadonlyMap<string, Field<T>>,
  searchable: readonly Field<T>[],
  query: FilterQuery,
) {
  const term = query.search.trim().toLowerCase();
  const rules = query.filters.filter((rule) => !isIncomplete(rule));
  if (!term && !rules.length) return rows;

  const found = (data: T) =>
    !term ||
    searchable.some((field) =>
      String(field.read(data) ?? "")
        .toLowerCase()
        .includes(term),
    );
  const passes = (data: T) => {
    const test = ({ key, operator, value }: FilterRule) => {
      const field = fields.get(key);
      return matches(field?.read(data), operator, value, field?.kind);
    };
    if (!rules.length) return true;
    return query.join === "or" ? rules.some(test) : rules.every(test);
  };

  return rows.filter(({ data }) => found(data) && passes(data));
}

/**
 * Count rows per value of one column. The column's own filters are ignored, so
 * the counts show what selecting another option would add.
 */
export function facetCounts<T>(
  rows: readonly Row<T>[],
  fields: readonly Field<T>[],
  searchable: readonly Field<T>[],
  query: FilterQuery,
  key: string,
) {
  const index = new Map(fields.map((field) => [field.id, field]));
  const field = index.get(key);
  const counts = new Map<string, number>();
  if (!field) return counts;
  const others = {
    ...query,
    // With "or", other rules widen the result instead of narrowing this column.
    filters:
      query.join === "or" ? [] : query.filters.filter((f) => f.key !== key),
  };
  for (const { data } of filterRows(rows, index, searchable, others)) {
    const value = field.read(data);
    for (const item of new Set(Array.isArray(value) ? value : [value])) {
      if (isEmpty(item)) continue;
      counts.set(String(item), (counts.get(String(item)) ?? 0) + 1);
    }
  }
  return counts;
}

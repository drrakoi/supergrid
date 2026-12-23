import type { Field, Operator, Query, Row } from "./types.js";

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function matches(actual: unknown, operator: Operator, expected: unknown) {
  const text = String(actual ?? "");
  const target = String(expected);
  switch (operator) {
    case "contains":
      return text.toLowerCase().includes(target.toLowerCase());
    case "gt":
      return Number(actual) > Number(expected);
    case "lt":
      return Number(actual) < Number(expected);
    case "not":
      return text !== target;
    default:
      return text === target;
  }
}

function compareValues<T>(field: Field<T>, a: unknown, b: unknown) {
  if (field.compare) return field.compare(a, b);
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

function filterRows<T>(
  rows: readonly Row<T>[],
  fields: ReadonlyMap<string, Field<T>>,
  searchable: readonly Field<T>[],
  query: Query,
) {
  const term = query.search.trim().toLowerCase();
  if (!term && !query.filters.length) return rows;
  const found = (data: T) =>
    !term ||
    searchable.some((field) =>
      String(field.read(data) ?? "")
        .toLowerCase()
        .includes(term),
    );

  return rows.filter(
    ({ data }) =>
      found(data) &&
      query.filters.every(({ key, operator, value }) =>
        matches(fields.get(key)?.read(data), operator, value),
      ),
  );
}

function sortRows<T>(
  rows: readonly Row<T>[],
  fields: ReadonlyMap<string, Field<T>>,
  sort: Query["sort"],
) {
  if (!sort) return rows;
  const rules = [sort, ...(sort.secondary ?? [])].flatMap((rule) => {
    const field = fields.get(rule.key);
    return field ? [{ field, sign: rule.direction === "asc" ? 1 : -1 }] : [];
  });
  if (!rules.length) return rows;

  return [...rows].sort((x, y) => {
    for (const { field, sign } of rules) {
      const a = field.read(x.data);
      const b = field.read(y.data);
      // Missing values stay last in both directions.
      const delta =
        a == null || b == null
          ? Number(a == null) - Number(b == null)
          : sign * compareValues(field, a, b);
      if (delta) return delta;
    }
    return 0;
  });
}

export function processRows<T>(
  rows: readonly Row<T>[],
  fields: Field<T>[],
  query: Query,
  searchFields?: readonly string[],
) {
  const index = new Map(fields.map((field) => [field.id, field]));
  const searchable = searchFields
    ? fields.filter((field) => searchFields.includes(field.id))
    : fields;

  return sortRows(
    filterRows(rows, index, searchable, query),
    index,
    query.sort,
  );
}

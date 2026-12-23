import { filterRows } from "./filtering.js";
import { sortRows } from "./sorting.js";
import type { Field, Query, Row } from "./types.js";

export function processRows<T>(
  rows: readonly Row<T>[],
  fields: readonly Field<T>[],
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

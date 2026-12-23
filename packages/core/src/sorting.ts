import type { Field, Row, Sort, SortRule } from "./types.js";

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/** Flatten a sort into rules in priority order. */
export function sortRules(sort: Sort): SortRule[] {
  if (!sort) return [];
  return [
    { key: sort.key, direction: sort.direction },
    ...(sort.secondary ?? []),
  ];
}

export function toSort([first, ...secondary]: readonly SortRule[]): Sort {
  if (!first) return null;
  return secondary.length ? { ...first, secondary } : { ...first };
}

/** Cycle one column through ascending, descending and unsorted. */
export function cycleSort(rules: readonly SortRule[], key: string): SortRule[] {
  const rule = rules.find((item) => item.key === key);
  if (!rule) return [...rules, { key, direction: "asc" }];
  if (rule.direction === "desc")
    return rules.filter((item) => item.key !== key);
  return rules.map((item) =>
    item.key === key ? { key, direction: "desc" } : item,
  );
}

/** The order of two texts, with numbers inside them compared as numbers. */
export const compareText = (a: string, b: string) => collator.compare(a, b);

function compareValues<T>(field: Field<T>, a: unknown, b: unknown) {
  if (field.compare) return field.compare(a, b);
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return +a - +b;
  return collator.compare(String(a), String(b));
}

export function sortRows<T>(
  rows: readonly Row<T>[],
  fields: ReadonlyMap<string, Field<T>>,
  sort: Sort,
) {
  const rules = sortRules(sort).flatMap((rule) => {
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

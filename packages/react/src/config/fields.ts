import type { Field } from "@supergrid/core";
import { createTranslate, type Translate } from "../labels.js";
import type {
  Column,
  ColumnFilter,
  ColumnOption,
  ColumnType,
  FilterType,
} from "../types.js";

export type Pin = "left" | "right" | undefined;

export interface GridField<T extends object> extends Field<T> {
  column: Column<T>;
  label: string;
  type: ColumnType;
  pinned: Pin;
  options?: readonly ColumnOption[];
  groupable: boolean;
  /** Null when the column cannot be filtered. */
  filter: ColumnFilter | null;
}

export function infer(v: unknown): ColumnType {
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "number") return "number";
  if (
    v instanceof Date ||
    (typeof v === "string" && /^\d{4}-\d\d-\d\d/.test(v))
  )
    return "date";
  if (typeof v === "object" && v) return "json";
  if (typeof v === "string" && /^https?:\/\//.test(v)) return "url";
  if (typeof v === "string" && /^\S+@\S+\.\S+$/.test(v)) return "email";
  return "text";
}

function humanize(id: string) {
  return id
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase());
}

const FILTERS: Partial<Record<ColumnType, FilterType | null>> = {
  number: "range",
  decimal: "range",
  currency: "range",
  percentage: "range",
  progress: "range",
  rating: "range",
  trend: "range",
  date: "date-range",
  datetime: "date-range",
  relative: "date-range",
  badge: "multi-select",
  tag: "multi-select",
  indicator: "multi-select",
  select: "multi-select",
  multiselect: "multi-select",
  boolean: "boolean",
  checkbox: "boolean",
  switch: "boolean",
  "avatar-group": null,
  avatar: null,
  image: null,
  sparkline: null,
  json: null,
  time: null,
  duration: null,
  button: null,
  actions: null,
};

const yesNo = (t: Translate): ColumnOption[] => [
  { label: t("Yes"), value: true },
  { label: t("No"), value: false },
];

function resolveFilter(
  { filter, options }: Pick<Column<never>, "filter" | "options">,
  type: ColumnType,
): ColumnFilter | null {
  if (filter === false) return null;
  if (filter) return filter;
  if (options) return { type: "multi-select", faceted: true };
  const inferred = FILTERS[type];
  if (inferred === null) return null;
  return { type: inferred ?? "text", faceted: inferred === "multi-select" };
}

function columnReader<T extends object>(column: Column<T>) {
  return "id" in column ? column.value : (row: T) => row[column.key];
}

/** Resolve configured columns, or infer them from the first row. */
export function resolveColumns<T extends object>(
  columns: readonly Column<T>[] | undefined,
  sample: T | undefined,
): readonly Column<T>[] {
  return (
    columns ?? Object.keys(sample ?? {}).map((key) => ({ key }) as Column<T>)
  );
}

export function columnTypes<T extends object>(
  columns: readonly Column<T>[],
  sample: T | undefined,
): ColumnType[] {
  return columns.map(
    (column) =>
      column.type ??
      (column.render && !sample
        ? "text"
        : infer(sample && columnReader(column)(sample))),
  );
}

/** Derive everything the table, filters and editors need to know once. */
export function createFields<T extends object>(
  columns: readonly Column<T>[],
  types: readonly ColumnType[],
  t: Translate = createTranslate(),
): GridField<T>[] {
  return columns.map((column, index) => {
    const id = "id" in column ? column.id : column.key;
    const type = types[index];
    const filter = resolveFilter(column, type);
    return {
      id,
      column,
      type,
      filter,
      groupable:
        column.groupable ??
        ["multi-select", "select", "boolean"].includes(filter?.type ?? ""),
      label: column.label ?? humanize(id),
      pinned: column.pinned,
      read: columnReader(column),
      plain: !("id" in column),
      compare: column.compare,
      kind:
        filter?.type === "range"
          ? "number"
          : filter?.type === "date-range"
            ? "date"
            : undefined,
      options:
        column.options?.map((option) =>
          typeof option === "string"
            ? { label: option, value: option }
            : option,
        ) ?? (filter?.type === "boolean" ? yesNo(t) : undefined),
    };
  });
}

/**
 * Choose what the search box looks at. Subtitles and requested data keys are
 * searchable even without a column of their own.
 */
export function createSearch<T extends object>(
  fields: readonly GridField<T>[],
  requested: readonly string[] | undefined,
): { fields: Field<T>[]; keys: string[] } {
  const explicit = fields.some(({ column }) => column.searchable === true);
  const keys = new Set(
    requested ??
      fields
        .filter(({ column }) =>
          explicit ? column.searchable === true : column.searchable !== false,
        )
        .flatMap(({ id, column }) =>
          column.type === "user" && column.subtitle
            ? [id, column.subtitle]
            : [id],
        ),
  );
  const known = new Set(fields.map((field) => field.id));
  const extra = [...keys]
    .filter((key) => !known.has(key))
    .map((id) => ({
      id,
      plain: true,
      read: (row: T) => (row as Record<string, unknown>)[id],
    }));
  return { fields: [...fields, ...extra], keys: [...keys] };
}

/** Row controls are always fixed. Inline action buttons are too wide for that. */
export const actionPin = (pins: readonly Pin[], menu: boolean) =>
  menu || pins.includes("right") ? "right" : undefined;

/** Left is where a line starts, so fixed columns mirror from right to left. */
export function pinStyle(pin: Pin, index: number | string) {
  const offset = `var(--sg-offset-${index}, 0px)`;
  return (
    pin &&
    (pin === "left" ? { insetInlineStart: offset } : { insetInlineEnd: offset })
  );
}

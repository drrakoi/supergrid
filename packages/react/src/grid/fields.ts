import type { Field } from "@supergrid/core";
import type { Column } from "../types.js";

export type Pin = "left" | "right" | undefined;

export interface GridField<T extends object> extends Field<T> {
  column: Column<T>;
  label: string;
}

function humanize(id: string) {
  return id
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase());
}

/** Resolve configured columns, or infer them from the first row. */
export function createFields<T extends object>(
  columns: readonly Column<T>[] | undefined,
  sample: T | undefined,
): GridField<T>[] {
  const resolved =
    columns ?? Object.keys(sample ?? {}).map((key) => ({ key }) as Column<T>);
  return resolved.map((column) => {
    const id = "id" in column ? column.id : column.key;
    return {
      id,
      column,
      label: column.label ?? humanize(id),
      read: "id" in column ? column.value : (row: T) => row[column.key],
      compare: column.compare,
    };
  });
}

/** Make user subtitles searchable when they have no column of their own. */
export function withSubtitles<T extends object>(
  fields: readonly GridField<T>[],
): Field<T>[] {
  const ids = new Set(fields.map((field) => field.id));
  const subtitles = new Set(
    fields.flatMap(({ column }) =>
      column.type === "user" && column.subtitle && !ids.has(column.subtitle)
        ? [column.subtitle]
        : [],
    ),
  );

  return [
    ...fields,
    ...Array.from(subtitles, (id) => ({ id, read: (row: T) => row[id] })),
  ];
}

export function pinStyle(pin: Pin, index: number) {
  return pin && { [pin]: `var(--sg-offset-${index}, 0px)` };
}

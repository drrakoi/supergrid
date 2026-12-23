import { csv, type Row } from "@supergrid/core";
import type { GridField } from "./fields.js";

export function downloadRows<T extends object>(
  rows: readonly Row<T>[],
  fields: readonly GridField<T>[],
  name: string,
  format: "csv" | "json",
) {
  const records = rows.map(({ data }) =>
    Object.fromEntries(
      fields.map(({ id, column, read }) => [
        id,
        column.exportValue ? column.exportValue(data) : read(data),
      ]),
    ),
  );
  const content =
    format === "csv"
      ? csv(
          records,
          fields.map((field) => field.id),
        )
      : JSON.stringify(records);
  const url = URL.createObjectURL(new Blob([content]));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

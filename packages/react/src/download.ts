import { csv, type ExportFormat } from "@supergrid/core";
import type { GridField } from "./config/fields.js";

export function downloadRows<T extends object>(
  rows: readonly T[],
  fields: readonly GridField<T>[],
  name: string,
  format: ExportFormat,
) {
  const records = rows.map((data) =>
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
  const url = URL.createObjectURL(
    new Blob([content], {
      type: format === "csv" ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

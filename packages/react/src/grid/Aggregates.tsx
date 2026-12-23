import type { Row } from "@supergrid/core";
import type { GridField } from "./fields.js";

function aggregate<T extends object>(
  { column, read }: GridField<T>,
  rows: readonly Row<T>[],
) {
  if (column.aggregate === "count") return rows.length;
  const sum = rows.reduce((total, row) => total + Number(read(row.data)), 0);
  return column.aggregate === "average" ? sum / (rows.length || 1) : sum;
}

export function Aggregates<T extends object>({
  columns,
  rows,
}: {
  columns: readonly GridField<T>[];
  rows: readonly Row<T>[];
}) {
  const fields = columns.filter((field) => field.column.aggregate);
  if (!fields.length) return null;

  return (
    <div>
      {fields.map((field) => (
        <strong key={field.id}>
          {field.label} · {aggregate(field, rows)}
        </strong>
      ))}
    </div>
  );
}

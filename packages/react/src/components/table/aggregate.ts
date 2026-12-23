import { formatDuration, type Row } from "@supergrid/core";
import { createElement, type ReactNode } from "react";
import type { GridField } from "../../config/fields.js";
import type { createFormatters } from "../../formatters.js";
import type { Translate } from "../../labels.js";

/** The raw total of one column, or undefined if it has none. */
export function aggregateValue<T extends object>(
  { column, read }: GridField<T>,
  rows: readonly Row<T>[],
): unknown {
  const { aggregate } = column;
  if (!aggregate) return undefined;
  if (typeof aggregate === "function")
    return aggregate(rows.map((row) => row.data));
  if (aggregate === "count") return rows.length;
  const sum = rows.reduce((total, row) => total + Number(read(row.data)), 0);
  return aggregate === "average" ? sum / (rows.length || 1) : sum;
}

/** A total, formatted like the cells above it. */
export function formatAggregate<T extends object>(
  { column, type }: GridField<T>,
  value: unknown,
  formatters: ReturnType<typeof createFormatters>,
): ReactNode {
  if (typeof value !== "number") return value as ReactNode;
  if (column.aggregate === "count") return formatters.number(value, "number");
  if (type === "duration")
    return value
      ? formatDuration(value)
      : createElement("span", { className: "sg-missing" }, "—");
  return formatters.number(
    value,
    type === "currency" || type === "percentage" || type === "decimal"
      ? type
      : // A fixed number of digits, so an average does not jump as it changes.
        column.aggregate === "average"
        ? "decimal"
        : "number",
    column.currency,
  );
}

/** How far a value is towards the column's target, for the bar in its cell. */
export function targetProps<T extends object>(
  field: GridField<T>,
  value: unknown,
  formatters: ReturnType<typeof createFormatters>,
  t: Translate,
) {
  const { target } = field.column;
  if (!target || typeof value !== "number" || !value) return undefined;
  const show = (amount: number) =>
    String(
      formatAggregate(
        { ...field, column: { ...field.column, aggregate: "sum" } },
        amount,
        formatters,
      ),
    );
  const amounts = {
    amount: show(Math.abs(value - target)),
    target: show(target),
  };
  return {
    "data-target": value > target ? "over" : value === target ? "met" : "under",
    "data-tip":
      value === target
        ? t("Reached {target}", amounts)
        : t(
            value > target
              ? "{amount} over {target}"
              : "{amount} left of {target}",
            amounts,
          ),
    style: { "--sg-progress": Math.min(1, value / target) } as object,
  };
}

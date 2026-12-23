import { useSyncExternalStore } from "react";
import type { createFormatters } from "../../formatters.js";
import type { Sheet } from "../../hooks/useSheet.js";
import { useText } from "../../labels.js";
import { formatAggregate } from "./aggregate.js";

/** Size and totals of the selected cells, below the rows. */
export function SheetBar<T extends object>({
  sheet,
  formatters,
}: {
  sheet: Sheet<T>;
  formatters: ReturnType<typeof createFormatters>;
}) {
  const t = useText();
  const { store } = sheet;
  const { skipped } = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.get,
  );
  const area = sheet.bounds();
  const cells = area ? sheet.cells(area).flat() : [];
  const numbers = cells.flatMap(({ row, field }) => {
    const value = field.read(row.data);
    return typeof value === "number" ? [{ value, field }] : [];
  });
  const kinds = new Set(numbers.map(({ field }) => field.type));
  const sum = numbers.reduce((total, { value }) => total + value, 0);
  /** Mixed columns have no common unit, so their totals are plain numbers. */
  const show = (value: number) =>
    kinds.size === 1
      ? formatAggregate(
          {
            ...numbers[0].field,
            column: { ...numbers[0].field.column, aggregate: "sum" },
          },
          value,
          formatters,
        )
      : formatters.number(value, "number");
  const several = cells.length > 1;
  const values = numbers.map(({ value }) => value);

  return (
    <div className="sg-sheet-bar" role="status">
      <span>
        {several && area
          ? t("{rows} × {columns} cells", {
              rows: area.bottom - area.top + 1,
              columns: area.right - area.left + 1,
            })
          : t("Drag across cells to see totals")}
      </span>
      {!!skipped && (
        <span className="sg-sheet-skipped">
          {t(
            skipped === 1
              ? "{count} cell was left unchanged"
              : "{count} cells were left unchanged",
            { count: skipped },
          )}
        </span>
      )}
      {several && values.length > 1 && (
        <dl>
          {(
            [
              ["Sum", sum],
              ["Average", sum / values.length],
              ["Lowest", values.reduce((a, b) => Math.min(a, b))],
              ["Highest", values.reduce((a, b) => Math.max(a, b))],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>{show(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

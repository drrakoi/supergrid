import { useSyncExternalStore } from "react";
import { pinStyle, type GridField, type Pin } from "../../config/fields.js";
import type { createFormatters } from "../../formatters.js";
import type { TableModel } from "../../hooks/useTableModel.js";
import { useText } from "../../labels.js";
import { aggregateValue, formatAggregate } from "./aggregate.js";

const never = () => () => {};
const nothing = () => undefined;

/** Totals under the columns they add up, closed off with a double rule. */
export function TotalsRow<T extends object>({
  model,
  partial,
  nested,
  selectable,
  actionPin,
  hasActions,
  formatters,
}: {
  model: TableModel<T>;
  /** Only one server page is loaded, so these are not the grand totals. */
  partial: boolean;
  nested: boolean;
  selectable: boolean;
  actionPin: Pin;
  hasActions: boolean;
  formatters: ReturnType<typeof createFormatters>;
}) {
  const t = useText();
  const { columns, feed, folded, list, pins, sumOf } = model;
  // Totals follow a feed on their own, without rendering the table again.
  useSyncExternalStore(
    feed?.subscribe ?? never,
    feed?.getSnapshot ?? nothing,
    feed?.getSnapshot ?? nothing,
  );

  function total(field: GridField<T>) {
    const { aggregate } = field.column;
    const sum =
      aggregate === "sum" || aggregate === "average" ? sumOf(field) : undefined;
    if (sum === undefined) return aggregateValue(field, list);
    return aggregate === "sum" ? sum : sum / (list.length || 1);
  }

  return (
    <tr>
      {nested && (
        <td
          className="sg-utility"
          data-pin="left"
          style={pinStyle("left", "details")}
        />
      )}
      {selectable && (
        <td
          className="sg-utility"
          data-pin="left"
          style={pinStyle("left", "select")}
        />
      )}
      {columns.map((field, index) => {
        const { aggregate, align } = field.column;
        if (folded.has(field.id))
          return <td key={field.id} className="sg-folded" />;
        return (
          <td
            key={field.id}
            data-pin={pins[index]}
            style={{ textAlign: align, ...pinStyle(pins[index], index) }}
          >
            {aggregate ? (
              <>
                {(aggregate === "average" || aggregate === "count") && (
                  <small>
                    {t(aggregate === "count" ? "Count" : "Average")}
                    {/* A space keeps its place in both directions. */}
                    {"\u2002"}
                  </small>
                )}
                {formatAggregate(field, total(field), formatters)}
              </>
            ) : (
              index === 0 && t(partial ? "Page total" : "Total")
            )}
          </td>
        );
      })}
      {hasActions && (
        <td data-pin={actionPin} style={pinStyle(actionPin, "actions")} />
      )}
    </tr>
  );
}

import {
  selectionStatus,
  type GridApi,
  type Group,
  type Id,
} from "@supergrid/core";
import { pinStyle, type GridField, type Pin } from "../../config/fields.js";
import type { Selection } from "../../config/resolve.js";
import type { createFormatters } from "../../formatters.js";
import type { TableModel } from "../../hooks/useTableModel.js";
import { Checkbox, IconButton } from "../primitives/foundation.js";
import { display } from "../renderers/display.js";
import { useText } from "../../labels.js";
import { aggregateValue, formatAggregate, targetProps } from "./aggregate.js";

/** The line above a group. Totals sit in the columns they belong to. */
export function GroupRow<T extends object>({
  item,
  group,
  field,
  collapsed,
  controls,
  hasActions,
  actionPin,
  grid,
  model,
  selection,
  selected,
  formatters,
}: {
  item: string;
  group: Group<T>;
  field: GridField<T>;
  collapsed: boolean;
  /** Columns with row controls in front of the data. */
  controls: number;
  hasActions: boolean;
  actionPin: Pin;
  grid: GridApi<T>;
  model: TableModel<T>;
  selection: Selection<T>;
  selected: ReadonlySet<Id>;
  formatters: ReturnType<typeof createFormatters>;
}) {
  const t = useText();
  const { columns, pins } = model;
  const first = columns.findIndex(({ column }) => column.aggregate);
  // The label takes every column up to the first total, and at least one.
  const lead = first < 0 ? columns.length : Math.max(1, first);
  // Fixed columns keep the label in view while the totals scroll past it.
  const unpinned = pins.findIndex((pin) => pin !== "left");
  const fixed = Math.min(lead, unpinned < 0 ? lead : unpinned);
  const name = group.key || t("No value");
  const { status, selectable } = selectionStatus(
    group.rows,
    selected,
    selection?.allowed,
  );
  const names = { column: field.label.toLowerCase(), group: name };
  const sample = group.rows[0]?.data;

  return (
    <tr className="sg-group" data-item={item}>
      <td
        colSpan={controls + (fixed || lead)}
        data-pin={fixed ? "left" : undefined}
        style={fixed ? { insetInlineStart: 0 } : undefined}
      >
        <span className="sg-group-title">
          <IconButton
            className="sg-expander"
            icon={collapsed ? "expand" : "collapse"}
            aria-expanded={!collapsed}
            label={t("Toggle {column} {group}", names)}
            data-tip={undefined}
            onClick={() => grid.toggleGroup(group.key)}
          />
          {selection && !selection.single && (
            <Checkbox
              aria-label={t("Select {column} {group}", names)}
              disabled={!selectable}
              checked={status === "all"}
              indeterminate={status === "some"}
              onCheckedChange={(checked) =>
                grid.selectMany(
                  group.rows
                    .filter((row) => selection.allowed(row.data))
                    .map((row) => row.id),
                  checked,
                )
              }
            />
          )}
          {group.key && sample
            ? display(field, sample, group.value, grid, formatters)
            : name}
          {/* A server page may hold only part of the group. */}
          {!model.server && (
            <span className="sg-count">
              {group.rows.length.toLocaleString()}
            </span>
          )}
        </span>
      </td>
      {fixed > 0 && fixed < lead && <td colSpan={lead - fixed} />}
      {columns.slice(lead).map((column, offset) => {
        // A server page may hold only part of the group.
        const value = model.server
          ? undefined
          : aggregateValue(column, group.rows);
        const progress = targetProps(column, value, formatters, t);
        if (model.folded.has(column.id))
          return <td key={column.id} className="sg-folded" />;
        const pin = pins[lead + offset];
        return (
          <td
            key={column.id}
            {...progress}
            data-pin={pin}
            style={{
              textAlign: column.column.align,
              ...pinStyle(pin, lead + offset),
              ...progress?.style,
            }}
          >
            {value !== undefined && formatAggregate(column, value, formatters)}
          </td>
        );
      })}
      {hasActions && (
        <td data-pin={actionPin} style={pinStyle(actionPin, "actions")} />
      )}
    </tr>
  );
}

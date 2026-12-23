import {
  selectionStatus,
  type GridApi,
  type Id,
  type State,
} from "@supergrid/core";
import { actionPin, pinStyle } from "../../config/fields.js";
import type { Selection } from "../../config/resolve.js";
import type { TableModel } from "../../hooks/useTableModel.js";
import type { SuperTableProps } from "../../types.js";
import { Checkbox } from "../primitives/foundation.js";
import { HeaderCell } from "./HeaderCell.js";
import { useText } from "../../labels.js";

export function TableHeader<T extends object, C extends object>({
  props,
  grid,
  state,
  model,
  selection,
  selected,
  nested,
  menu,
}: {
  props: SuperTableProps<T, C>;
  grid: GridApi<T>;
  state: State<T>;
  model: TableModel<T>;
  selection: Selection<T>;
  selected: ReadonlySet<Id>;
  nested: boolean;
  menu: boolean;
}) {
  const { columns, pins } = model;
  const t = useText();
  const end = actionPin(pins, menu);

  const start = Number(nested) + Number(!!selection);

  return (
    <>
      {columns.some(({ column }) => column.group) && (
        <tr className="sg-column-groups">
          {start > 0 && (
            <td
              colSpan={start}
              data-pin="left"
              style={pinStyle("left", nested ? "details" : "select")}
            />
          )}
          {columnGroups(columns, pins).map(({ name, from, to }) => {
            const pin = pins[from];
            return (
              <th
                key={from}
                scope={name ? "colgroup" : undefined}
                colSpan={to - from + 1}
                data-pin={pin}
                style={pinStyle(pin, pin === "right" ? to : from)}
              >
                {name && <span>{name}</span>}
              </th>
            );
          })}
          {props.actions && (
            <td data-pin={end} style={pinStyle(end, "actions")} />
          )}
        </tr>
      )}
      <tr>
        {nested && (
          <th
            className="sg-utility"
            data-pin="left"
            data-index="details"
            style={pinStyle("left", "details")}
          >
            <span className="sg-sr-only">{t("Details")}</span>
          </th>
        )}
        {selection && (
          <th
            className="sg-utility"
            data-pin="left"
            data-index="select"
            style={pinStyle("left", "select")}
          >
            {selection.single ? (
              <span className="sg-sr-only">{t("Select")}</span>
            ) : (
              <SelectPage
                grid={grid}
                model={model}
                selected={selected}
                allowed={selection.allowed}
              />
            )}
          </th>
        )}
        {columns.map((field, index) => (
          <HeaderCell
            key={field.id}
            field={field}
            index={index}
            pin={pins[index]}
            grid={grid}
            state={state}
            order={model.order}
            sortable={props.sortable !== false}
            menu={props.columnMenu !== false}
            grouped={model.groupField?.id === field.id}
            resizable={props.resizable}
            reorderable={props.reorderable}
            folded={model.folded.has(field.id)}
          />
        ))}
        {props.actions && (
          <th
            className={menu ? "sg-utility sg-actions" : undefined}
            data-pin={end}
            data-index="actions"
            style={pinStyle(end, "actions")}
          >
            {menu ? (
              <span className="sg-sr-only">{t("Actions")}</span>
            ) : (
              t("Actions")
            )}
          </th>
        )}
      </tr>
    </>
  );
}

/** Runs of neighboring columns with the same heading and pinned side. */
function columnGroups<T extends object>(
  columns: TableModel<T>["columns"],
  pins: TableModel<T>["pins"],
) {
  const runs: { name?: string; from: number; to: number }[] = [];
  columns.forEach(({ column }, index) => {
    const run = runs.at(-1);
    if (run && run.name === column.group && pins[run.to] === pins[index])
      run.to = index;
    else runs.push({ name: column.group, from: index, to: index });
  });
  return runs;
}

function SelectPage<T extends object>({
  grid,
  model,
  selected,
  allowed,
}: {
  grid: GridApi<T>;
  model: TableModel<T>;
  selected: ReadonlySet<Id>;
  allowed: (row: T) => boolean;
}) {
  const t = useText();
  const { status, selectable } = selectionStatus(
    model.visible,
    selected,
    allowed,
  );
  return (
    <Checkbox
      aria-label={t("Select all rows on this page")}
      disabled={!selectable}
      checked={status === "all"}
      indeterminate={status === "some"}
      onCheckedChange={(value) =>
        value ? grid.selectAll("page") : grid.deselectAll("page")
      }
    />
  );
}

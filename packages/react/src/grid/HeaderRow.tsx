import type { GridApi, Id, Row, State } from "@supergrid/core";
import type { Props } from "../types.js";
import { Checkbox } from "../ui/foundation.js";
import type { GridField, Pin } from "./fields.js";
import { HeaderCell } from "./HeaderCell.js";

export function HeaderRow<T extends object, C extends object>({
  props,
  grid,
  state,
  rows,
  columns,
  pins,
  selected,
  nested,
  menu,
}: {
  props: Props<T, C>;
  grid: GridApi<T>;
  state: State<T>;
  rows: readonly Row<T>[];
  columns: readonly GridField<T>[];
  pins: readonly Pin[];
  selected: ReadonlySet<Id>;
  nested: boolean;
  menu: boolean;
}) {
  const single =
    typeof props.selectable === "object" && props.selectable.mode === "single";
  const order = columns.map((field) => field.id);

  return (
    <tr>
      {nested && <th className="sg-utility" aria-label="Details" />}
      {props.selectable && (
        <th className="sg-utility">
          {!single && (
            <SelectAll
              grid={grid}
              rows={rows}
              selected={selected}
              selectable={props.selectable}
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
          order={order}
          sortable={props.sortable}
          resizable={props.resizable}
          reorderable={props.reorderable}
        />
      ))}
      {props.actions && (
        <th className={menu ? "sg-utility sg-actions" : undefined}>
          {menu ? <span className="sg-sr-only">Actions</span> : "Actions"}
        </th>
      )}
    </tr>
  );
}

function SelectAll<T extends object>({
  grid,
  rows,
  selected,
  selectable,
}: {
  grid: GridApi<T>;
  rows: readonly Row<T>[];
  selected: ReadonlySet<Id>;
  selectable: Props<T>["selectable"];
}) {
  const disabled =
    typeof selectable === "object" ? selectable.disabled : undefined;
  let count = 0;
  let checked = 0;
  for (const row of rows) {
    if (disabled?.(row.data)) continue;
    count++;
    if (selected.has(row.id)) checked++;
  }

  return (
    <Checkbox
      aria-label="Select all"
      disabled={!count}
      checked={count > 0 && checked === count}
      indeterminate={checked > 0 && checked < count}
      onCheckedChange={(value) =>
        value ? grid.selectAll() : grid.clearSelection()
      }
    />
  );
}

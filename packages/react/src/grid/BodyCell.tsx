import type { GridApi, Id, State } from "@supergrid/core";
import { display } from "../cells.js";
import { GridCellEditor } from "../features/editor.js";
import type { createFormatters } from "../formatters.js";
import type { Props } from "../types.js";
import { pinStyle, type GridField, type Pin } from "./fields.js";

function adjacentCell(cell: HTMLTableCellElement, key: string) {
  const row = cell.parentElement;
  switch (key) {
    case "ArrowUp":
      return row?.previousElementSibling?.children[cell.cellIndex];
    case "ArrowDown":
      return row?.nextElementSibling?.children[cell.cellIndex];
    case "ArrowLeft":
      return cell.previousElementSibling;
    default:
      return cell.nextElementSibling;
  }
}

export function BodyCell<T extends object>({
  field: { id: key, column, read },
  index,
  pin,
  id,
  row,
  grid,
  state,
  editable,
  formatters,
  setSaveFailed,
}: {
  field: GridField<T>;
  index: number;
  pin: Pin;
  id: Id;
  row: T;
  grid: GridApi<T>;
  state: State<T>;
  editable: Props<T>["editable"];
  formatters: ReturnType<typeof createFormatters>;
  setSaveFailed: (failed: boolean) => void;
}) {
  const value = read(row);
  const editing =
    column.key !== undefined &&
    state.editing?.[0] === id &&
    state.editing[1] === key;

  function edit() {
    if (editable && column.key !== undefined && column.editable !== false)
      grid.edit(id, key);
  }

  async function save(updated: unknown) {
    const patch = { [key]: updated } as Partial<T>;
    if (typeof editable === "object")
      await editable.onSave?.({ ...row, ...patch }, row);
    grid.update(id, patch);
    setSaveFailed(false);
  }

  return (
    <td
      data-row={id}
      data-key={key}
      data-pin={pin}
      tabIndex={0}
      style={{ textAlign: column.align, ...pinStyle(pin, index) }}
      onDoubleClick={edit}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter") edit();
        if (!event.key.startsWith("Arrow")) return;
        event.preventDefault();
        const target = adjacentCell(event.currentTarget, event.key);
        if (target instanceof HTMLElement) target.focus();
      }}
    >
      {editing ? (
        <GridCellEditor
          value={value}
          label={"Edit " + key}
          cancel={() => grid.setState({ editing: null })}
          save={save}
          onError={() => setSaveFailed(true)}
        />
      ) : (
        display(column, row, value, grid, formatters)
      )}
    </td>
  );
}

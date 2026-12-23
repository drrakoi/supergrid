import type { GridApi, State } from "@supergrid/core";
import { Icon } from "../icons/index.js";
import { Button } from "../ui/foundation.js";
import { pinStyle, type GridField, type Pin } from "./fields.js";

export function HeaderCell<T extends object>({
  field: { id, column, label },
  index,
  pin,
  grid,
  state,
  order,
  sortable,
  resizable,
  reorderable,
}: {
  field: GridField<T>;
  index: number;
  pin: Pin;
  grid: GridApi<T>;
  state: State<T>;
  order: readonly string[];
  sortable?: boolean;
  resizable?: boolean;
  reorderable?: boolean;
}) {
  const direction = state.sort?.key === id ? state.sort.direction : undefined;
  const width = state.widths[id] ?? column.width ?? column.minWidth;

  function drop(from: string) {
    if (!order.includes(from)) return;
    const next = order.filter((key) => key !== from);
    next.splice(from === id ? order.indexOf(id) : next.indexOf(id), 0, from);
    grid.setState({ order: next });
  }

  return (
    <th
      data-pin={pin}
      data-index={index}
      style={{
        textAlign: column.align,
        ...pinStyle(pin, index),
        minWidth: width,
      }}
      draggable={reorderable}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", id)}
      onDragOver={(event) => reorderable && event.preventDefault()}
      onDrop={(event) =>
        reorderable && drop(event.dataTransfer.getData("text/plain"))
      }
      aria-sort={
        direction && (direction === "asc" ? "ascending" : "descending")
      }
    >
      <Button
        variant="ghost"
        className="sg-sort"
        disabled={!sortable}
        onClick={() => grid.sort(id, direction === "asc" ? "desc" : "asc")}
      >
        {label}
        {sortable && (
          <Icon
            name={
              direction
                ? direction === "asc"
                  ? "sortAsc"
                  : "sortDesc"
                : "sort"
            }
          />
        )}
      </Button>
      {resizable && (
        <ResizeHandle
          label={"Resize " + label}
          width={width ?? 100}
          onResize={(next) => grid.resizeColumn(id, next)}
        />
      )}
    </th>
  );
}

function ResizeHandle({
  label,
  width,
  onResize,
}: {
  label: string;
  width: number;
  onResize: (width: number) => void;
}) {
  return (
    <i
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={width}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const step = event.key === "ArrowLeft" ? -10 : 10;
        onResize(event.currentTarget.parentElement!.offsetWidth + step);
      }}
      onPointerDown={(event) => {
        const handle = event.currentTarget;
        handle.setPointerCapture(event.pointerId);
        handle.dataset.origin = String(
          handle.parentElement!.offsetWidth - event.clientX,
        );
      }}
      onPointerMove={(event) => {
        const handle = event.currentTarget;
        if (handle.hasPointerCapture(event.pointerId))
          onResize(Number(handle.dataset.origin) + event.clientX);
      }}
    />
  );
}

import type { PointerEvent } from "react";
import { sortRules, type GridApi, type State } from "@supergrid/core";
import { pinStyle, type GridField, type Pin } from "../../config/fields.js";
import { Icon } from "../../icons/index.js";
import { Button, IconButton } from "../primitives/foundation.js";
import { isRtl, logicalKey } from "../../hooks/useDirection.js";
import { ColumnMenu } from "./ColumnMenu.js";
import { useText } from "../../labels.js";

export function HeaderCell<T extends object>({
  field,
  index,
  pin,
  grid,
  state,
  order,
  sortable,
  menu,
  grouped,
  resizable,
  reorderable,
  folded,
}: {
  field: GridField<T>;
  index: number;
  pin: Pin;
  grid: GridApi<T>;
  state: State<T>;
  order: readonly string[];
  sortable?: boolean;
  menu: boolean;
  grouped: boolean;
  resizable?: boolean;
  reorderable?: boolean;
  /** Without any value, only a strip is left of the column. */
  folded: boolean;
}) {
  const t = useText();
  const { id, column, label, groupable } = field;
  const rules = sortRules(state.sort);
  const priority = rules.findIndex((rule) => rule.key === id);
  const direction = rules[priority]?.direction;
  const chosen = state.widths[id];
  const width = chosen ?? column.width ?? column.minWidth;
  const canSort = !!sortable && column.sortable !== false;
  const hasMenu =
    menu &&
    (canSort ||
      groupable ||
      column.pinnable !== false ||
      column.hideable !== false);
  const sortIcon = direction
    ? direction === "asc"
      ? "sortAsc"
      : "sortDesc"
    : "sort";

  function drop(from: string) {
    if (!order.includes(from)) return;
    const next = order.filter((key) => key !== from);
    next.splice(from === id ? order.indexOf(id) : next.indexOf(id), 0, from);
    grid.setState({ order: next });
  }

  if (folded)
    return (
      <th scope="col" className="sg-folded" data-index={index}>
        <IconButton
          icon="unfold"
          label={t("{column} is empty. Open it.", { column: label })}
          onClick={() => grid.unfoldColumn(id)}
        />
      </th>
    );

  return (
    <th
      scope="col"
      data-pin={pin}
      data-index={index}
      data-align={column.align}
      data-tone={typeof column.tone === "string" ? column.tone : undefined}
      data-clipped={chosen !== undefined || undefined}
      style={{
        textAlign: column.align,
        ...pinStyle(pin, index),
        minWidth: width,
        maxWidth: chosen,
      }}
      draggable={reorderable}
      onDragStart={(event) => {
        // The resize handle sits inside the draggable header.
        if (event.currentTarget.querySelector("[data-origin]"))
          event.preventDefault();
        else event.dataTransfer.setData("text/plain", id);
      }}
      onDragOver={(event) => reorderable && event.preventDefault()}
      onDrop={(event) =>
        reorderable && drop(event.dataTransfer.getData("text/plain"))
      }
      // Only the primary sort column is announced as sorted.
      aria-sort={
        priority === 0
          ? direction === "asc"
            ? "ascending"
            : "descending"
          : undefined
      }
    >
      <span className="sg-header">
        {canSort ? (
          <Button
            variant="ghost"
            className="sg-sort"
            data-tip={[
              column.description,
              t("Sort. Hold Shift to sort by several columns."),
            ]
              .filter(Boolean)
              .join("\n")}
            data-sorted={direction}
            onClick={(event) => {
              if (event.shiftKey) grid.toggleSort(id, true);
              else grid.sort(id, direction === "asc" ? "desc" : "asc");
            }}
          >
            <span className="sg-header-label">{label}</span>
            {!hasMenu && <Icon name={sortIcon} />}
          </Button>
        ) : (
          <span className="sg-header-label" data-tip={column.description}>
            {label}
          </span>
        )}
        {hasMenu && (
          <ColumnMenu
            field={field}
            pin={pin}
            grid={grid}
            rules={rules}
            icon={canSort ? sortIcon : "collapse"}
            sortable={canSort}
            grouped={grouped}
          />
        )}
        {direction && rules.length > 1 && (
          <span className="sg-priority" aria-hidden="true">
            {priority + 1}
          </span>
        )}
      </span>
      {resizable && (
        <ResizeHandle
          label={t("Resize {column}", { column: label })}
          width={width ?? 100}
          onResize={(next) => grid.resizeColumn(id, next)}
        />
      )}
    </th>
  );
}

/** Natural width of the rendered cells, ignoring any width already applied. */
function contentWidth(header: HTMLTableCellElement) {
  const table = header.closest("table")!;
  const cells = [
    header,
    ...table.querySelectorAll<HTMLTableCellElement>(
      `:scope > tbody > tr > td[data-key]:nth-child(${header.cellIndex + 1})`,
    ),
  ];
  return Math.max(
    ...cells.map((cell) => {
      const style = getComputedStyle(cell);
      const padding =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const label =
        cell === header ? cell.querySelector(".sg-header-label") : null;
      // Clipped header text reports its full width through scrollWidth.
      if (label) {
        const content = cell.querySelector<HTMLElement>(".sg-header")!;
        const extra = content.offsetWidth - label.clientWidth;
        return label.scrollWidth + extra + padding;
      }
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getBoundingClientRect().width + padding;
    }),
  );
}

/** The pointer's position, which grows in the direction of the text. */
const pointerAt = (event: PointerEvent<HTMLElement>) =>
  isRtl(event.currentTarget) ? -event.clientX : event.clientX;

function ResizeHandle({
  label,
  width,
  onResize,
}: {
  label: string;
  width: number;
  onResize: (width: number) => void;
}) {
  const t = useText();
  return (
    <i
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={width}
      data-tip={t("Drag to resize. Double-click or press Enter to fit.")}
      tabIndex={0}
      onDoubleClick={(event) =>
        onResize(
          Math.ceil(
            contentWidth(
              event.currentTarget.parentElement as HTMLTableCellElement,
            ),
          ),
        )
      }
      onKeyDown={(event) => {
        const header = event.currentTarget
          .parentElement as HTMLTableCellElement;
        if (event.key === "Enter") onResize(Math.ceil(contentWidth(header)));
        const key = logicalKey(event.key, header);
        if (key !== "ArrowLeft" && key !== "ArrowRight") return;
        event.preventDefault();
        const step = key === "ArrowLeft" ? -10 : 10;
        onResize(header.offsetWidth + step);
      }}
      onPointerDown={(event) => {
        const handle = event.currentTarget;
        handle.setPointerCapture(event.pointerId);
        handle.dataset.origin = String(
          handle.parentElement!.offsetWidth - pointerAt(event),
        );
      }}
      onPointerMove={(event) => {
        const handle = event.currentTarget;
        if (handle.hasPointerCapture(event.pointerId))
          onResize(Number(handle.dataset.origin) + pointerAt(event));
      }}
      onLostPointerCapture={(event) => {
        delete event.currentTarget.dataset.origin;
      }}
    />
  );
}

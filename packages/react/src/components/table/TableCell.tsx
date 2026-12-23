import { useContext, useEffect, useReducer, useRef } from "react";
import type { Feed, GridApi, Id, State } from "@supergrid/core";
import { pinStyle, type GridField, type Pin } from "../../config/fields.js";
import type { createFormatters } from "../../formatters.js";
import type { SuperTableProps } from "../../types.js";
import { CellEditor } from "../editors/CellEditor.js";
import { editorKind } from "../editors/values.js";
import { logicalKey } from "../../hooks/useDirection.js";
import { useText } from "../../labels.js";
import { display } from "../renderers/display.js";
import { patchOf, permission, type EditFailure } from "../../hooks/useEdits.js";
import { cellText } from "../../hooks/useSheet.js";
import { sameValue } from "../../hooks/useTableModel.js";
import { Icon } from "../../icons/index.js";
import { IconButton } from "../primitives/foundation.js";
import { targetProps } from "./aggregate.js";
import { painterOf } from "../renderers/paint.js";
import { LiveValue, flashChange } from "./LiveValue.js";
import { CellPeers, RoomContext } from "./Peers.js";

/** Find the next data cell. Details rows and spacers in between are skipped. */
function adjacentCell(cell: HTMLTableCellElement, key: string) {
  const row = cell.parentElement!;
  const cells = Array.from(
    row.querySelectorAll<HTMLElement>(":scope > td[data-key]"),
  );
  const step = (forward: boolean) => {
    let next: Element | null = row;
    do {
      next = forward ? next.nextElementSibling : next.previousElementSibling;
      const target = next?.querySelector<HTMLElement>(
        `:scope > td[data-key="${CSS.escape(cell.dataset.key!)}"]`,
      );
      if (target) return target;
    } while (next);
  };

  switch (key) {
    case "ArrowUp":
      return step(false);
    case "ArrowDown":
      return step(true);
    case "ArrowLeft":
      return cells[cells.indexOf(cell) - 1];
    case "ArrowRight":
      return cells[cells.indexOf(cell) + 1];
    case "Home":
      return cells[0];
    case "End":
      return cells.at(-1);
  }
}

/** Keep one cell in the tab order. React only sets the first one. */
function rove(cell: HTMLTableCellElement) {
  cell
    .closest("tbody")
    ?.querySelectorAll<HTMLElement>(":scope > tr > td[tabindex='0']")
    .forEach((other) => {
      if (other !== cell) other.tabIndex = -1;
    });
  cell.tabIndex = 0;
}

/** Light up the heading of the focused cell. The row is marked in CSS. */
function markColumn(cell: HTMLTableCellElement, active: boolean) {
  const headings = cell
    .closest("table")
    ?.querySelector(":scope > thead > tr:last-child")?.children;
  // An editor that closes takes its blur event with it, so clear them all.
  for (const heading of headings ?? []) heading.removeAttribute("data-active");
  headings?.[cell.cellIndex]?.toggleAttribute("data-active", active);
}

export function TableCell<T extends object>({
  field,
  index,
  pin,
  id,
  row: given,
  feed,
  changes,
  first,
  grid,
  state,
  grouped,
  folded,
  previous,
  highlight,
  ranges,
  editable,
  formatters,
  setFailure,
}: {
  field: GridField<T>;
  index: number;
  pin: Pin;
  id: Id;
  row: T;
  /** Where the row gets its latest values, if they change all the time. */
  feed?: Feed<T>;
  /** Unsaved edits of a row in a feed. */
  changes?: Partial<T>;
  first: boolean;
  grid: GridApi<T>;
  state: State<T>;
  grouped: boolean;
  /** The column is empty and only a strip of it is shown. */
  folded: boolean;
  /** The saved version of the row, if it has unsaved edits. */
  previous?: T;
  highlight?: boolean;
  ranges?: boolean;
  editable: SuperTableProps<T>["editable"];
  formatters: ReturnType<typeof createFormatters>;
  setFailure: (failure: EditFailure | undefined) => void;
}) {
  const t = useText();
  const cell = useRef<HTMLTableCellElement>(null);
  const { id: key, column } = field;
  function current() {
    const latest = feed?.getRow(id) ?? given;
    return feed && changes ? { ...latest, ...changes } : latest;
  }
  const row = current();
  const value = field.read(row);
  const width = state.widths[key];
  const { allowed, reason } = permission(field, row);
  const kind = editable && allowed ? editorKind(field, value) : undefined;
  /** Text typed on the cell, which starts the edit. */
  const seed = useRef<string | undefined>(undefined);
  // In groups the target belongs to the group, not to each row in it.
  const progress = grouped
    ? undefined
    : targetProps(field, value, formatters, t);
  const tone =
    typeof column.tone === "function"
      ? column.tone({ value, row })
      : column.tone;
  const editing =
    !!kind && state.editing?.[0] === id && state.editing[1] === key;
  const options = typeof editable === "object" ? editable : {};
  const draft = options.mode === "draft";
  const dirty = !!previous && !sameValue(field.read(previous), value);
  const open = state.openCells?.some(
    ([openId, column]) => openId === id && column === key,
  );
  const room = useContext(RoomContext);
  const tip =
    column.tooltip?.({ value, row }) ??
    (dirty
      ? t("Was {value}", {
          value: cellText(field, previous) || t("empty"),
        })
      : reason);

  useEffect(() => {
    if (editing) room?.move({ cell: [id, key], editing: true });
  }, [room, editing, id, key]);

  /** Set when updates can go straight into the cell. */
  const paint =
    feed &&
    !column.tooltip &&
    !column.target &&
    !column.input &&
    typeof column.tone !== "function"
      ? painterOf(field, formatters)
      : undefined;
  const [, update] = useReducer((count: number) => count + 1, 0);
  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  });
  const painted = !!paint;
  useEffect(() => {
    // Other cells render again, but only when their own value changes.
    if (!feed || painted) return;
    let known = field.read(latest.current());
    return feed.subscribeRow(id, () => {
      const next = field.read(latest.current());
      if (sameValue(known, next)) return;
      known = next;
      update();
    });
  }, [feed, painted, field, id]);

  const shown = useRef(value);
  useEffect(() => {
    const before = shown.current;
    shown.current = value;
    if (!highlight || editing || painted || sameValue(before, value)) return;
    if (cell.current) flashChange(cell.current, before, value);
  }, [value, highlight, editing, painted]);

  function edit(text?: string) {
    seed.current = text;
    if (kind) grid.edit(id, key);
  }

  function clear() {
    if (value == null || column.validate?.(null, row)) return;
    // Nothing is open to show an error in, so the table reports it.
    save(null).catch(() => fail(null));
  }

  function fail(updated: unknown, error?: unknown) {
    const reason =
      error instanceof Error && error.message ? ` ${error.message}` : "";
    setFailure({
      message:
        t("Unable to save {column}.", { column: field.label.toLowerCase() }) +
        reason,
      retry: () => void save(updated).catch((again) => fail(updated, again)),
    });
  }

  function close(refocus: boolean, move?: string) {
    const current = grid.getState().editing;
    if (current?.[0] === id && current[1] === key)
      grid.setState({ editing: null });
    if (!refocus || !cell.current) return;
    const target = (move && adjacentCell(cell.current, move)) || cell.current;
    // At once, so fast typing lands in the next cell.
    target.focus();
    // A list that closes takes the focus with it. Leave it alone if the person
    // has already moved on to something else.
    requestAnimationFrame(() => {
      const { activeElement } = document;
      if (!activeElement || activeElement === document.body) target.focus();
    });
  }

  async function save(updated: unknown) {
    const patch = patchOf(field, row, updated);
    const next = { ...row, ...patch };
    setFailure(undefined);
    if (draft) {
      grid.update(id, patch);
      return;
    }
    const persist = (updated: T) =>
      options.onSave
        ? options.onSave(updated, row)
        : options.onSaveAll?.([{ id, row: updated, previous: row }]);
    if (!options.optimistic) {
      await persist(next);
      grid.update(id, patch);
      return;
    }
    const undo = grid.updateOptimistic(id, patch);
    // The editor closes right away, so a failure is reported by the table.
    void (async () => {
      try {
        await persist(next);
      } catch (error) {
        undo();
        fail(updated, error);
      }
    })();
  }

  if (folded)
    return (
      <td
        className="sg-folded"
        data-row={id}
        data-key={key}
        tabIndex={-1}
        onClick={() => grid.unfoldColumn(key)}
      />
    );

  const input = kind && column.input;
  const content = input ? (
    <button
      type="button"
      tabIndex={-1}
      className="sg-field"
      data-empty={value == null || value === "" || undefined}
      data-tone={typeof input === "object" ? input.tone : undefined}
      style={{ textAlign: column.align }}
      aria-label={t("Edit {column}", { column: field.label })}
      onClick={() => edit()}
    >
      {typeof input === "object" && input.icon && <Icon name={input.icon} />}
      <span>
        {value == null || value === ""
          ? typeof input === "object" && input.placeholder
          : display(field, row, value, grid, formatters)}
      </span>
      {kind === "options" && <Icon name="collapse" />}
    </button>
  ) : feed && paint ? (
    <LiveValue
      key={field.type}
      feed={feed}
      id={id}
      read={() => field.read(current())}
      paint={paint}
      highlight={highlight && field.type !== "sparkline"}
    >
      {display(field, row, value, grid, formatters)}
    </LiveValue>
  ) : (
    display(field, row, value, grid, formatters)
  );

  return (
    <td
      ref={cell}
      data-row={id}
      data-key={key}
      data-pin={pin}
      data-tone={tone}
      data-editing={editing || undefined}
      className={column.className}
      {...progress}
      data-tip={tip ?? progress?.["data-tip"]}
      data-locked={editable && reason ? "" : undefined}
      data-dirty={dirty ? "" : undefined}
      data-open={open || undefined}
      data-field={input ? "" : undefined}
      data-blank={kind && !input && value == null ? "" : undefined}
      data-clipped={width !== undefined || undefined}
      tabIndex={first ? 0 : -1}
      style={{
        textAlign: column.align,
        maxWidth: width,
        ...pinStyle(pin, index),
        ...progress?.style,
      }}
      onFocus={(event) => {
        if (event.target === event.currentTarget) rove(event.currentTarget);
        markColumn(event.currentTarget, true);
        if (event.target === event.currentTarget)
          room?.move({ cell: [id, key], editing: false });
      }}
      onBlur={(event) => markColumn(event.currentTarget, false)}
      onDoubleClick={() => edit()}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === "F2") {
          if (kind) event.preventDefault();
          edit();
          return;
        }
        const typed =
          kind === "number" || kind === "duration" || kind === "time";
        const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
        // Start typing a number to replace it, as in a spreadsheet.
        if (
          plain &&
          ((typed && /^[\d.,-]$/.test(event.key)) ||
            // In a sheet, any letter starts a text.
            (ranges && kind === "text" && /^\S$/u.test(event.key)))
        ) {
          event.preventDefault();
          edit(event.key);
          return;
        }
        if (typed && plain && ["Delete", "Backspace"].includes(event.key)) {
          event.preventDefault();
          clear();
          return;
        }
        const target = adjacentCell(
          event.currentTarget,
          logicalKey(event.key, event.currentTarget),
        );
        if (target || event.key.startsWith("Arrow")) event.preventDefault();
        target?.focus();
      }}
    >
      {editing ? (
        <CellEditor
          field={field}
          kind={kind}
          row={row}
          value={value}
          seed={seed.current}
          close={close}
          save={save}
        />
      ) : column.details ? (
        <span className="sg-cell-line" data-align={column.align}>
          <span>{content}</span>
          <IconButton
            tabIndex={-1}
            className="sg-cell-toggle"
            icon={open ? "collapse" : "expand"}
            aria-expanded={!!open}
            label={t("Toggle {column} details", { column: field.label })}
            data-tip={undefined}
            onClick={() => grid.toggleCell(id, key)}
          />
        </span>
      ) : (
        content
      )}
      {room && <CellPeers id={id} column={key} />}
    </td>
  );
}

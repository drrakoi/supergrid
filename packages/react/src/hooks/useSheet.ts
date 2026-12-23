import { useEffect, useRef, useState, type RefObject } from "react";
import {
  fillSeries,
  parseTsv,
  toTsv,
  type GridApi,
  type Id,
  type Row,
} from "@supergrid/core";
import {
  editorKind,
  fromDraft,
  toDraft,
} from "../components/editors/values.js";
import type { GridField } from "../config/fields.js";
import { useBrowserLayoutEffect } from "./useBrowserLayoutEffect.js";
import { isRtl, logicalKey } from "./useDirection.js";
import { permission, type CellChange, type Edits } from "./useEdits.js";
import type { TableModel } from "./useTableModel.js";

type Cell = readonly [Id, string];
export interface Range {
  anchor: Cell;
  head: Cell;
}
interface Bounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Kept outside React state, so moving the range renders no rows. */
function createStore() {
  let range: Range | undefined;
  let message: number | undefined;
  const listeners = new Set<() => void>();
  let snapshot = { range, skipped: message };
  return {
    get: () => snapshot,
    set(next: Range | undefined, skipped?: number) {
      range = next;
      message = skipped;
      snapshot = { range, skipped: message };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
export type SheetStore = ReturnType<typeof createStore>;

/** The text a cell puts on the clipboard. Pasting it gives the same value. */
export function cellText<T extends object>(field: GridField<T>, row: T) {
  const value = field.read(row);
  if (value == null) return "";
  const option = field.options?.find((item) => item.value === value);
  if (option) return option.label;
  const kind = editorKind(field, value);
  return kind && kind !== "options" ? toDraft(kind, value) : String(value);
}

/** Read pasted text, or undefined if the cell does not accept it. */
function parseCell<T extends object>(
  field: GridField<T>,
  row: T,
  text: string,
): { value: unknown } | undefined {
  const current = field.read(row);
  const kind = editorKind(field, current);
  if (!kind) return undefined;
  let parsed: ReturnType<typeof fromDraft>;
  if (!text.trim()) parsed = { value: kind === "text" ? "" : null };
  else if (kind === "options") {
    const wanted = text.trim().toLowerCase();
    const option = field.options?.find(
      (item) =>
        item.label.toLowerCase() === wanted ||
        String(item.value).toLowerCase() === wanted,
    );
    if (!option) return undefined;
    parsed = { value: option.value };
  } else parsed = fromDraft(kind, text, field, current);
  if ("error" in parsed || field.column.validate?.(parsed.value, row))
    return undefined;
  return parsed;
}

/** Where each row is in a list. Worked out once per list, by id as text. */
const positions = new WeakMap<object, Map<string, number>>();
function positionsOf(rows: readonly Row<never>[]) {
  let known = positions.get(rows);
  if (!known) {
    known = new Map(rows.map(({ id }, i) => [String(id), i]));
    positions.set(rows, known);
  }
  return known;
}

const inside = (b: Bounds, row: number, column: number) =>
  row >= b.top && row <= b.bottom && column >= b.left && column <= b.right;

/**
 * Cell ranges as in a spreadsheet: drag or Shift to select, copy and paste,
 * fill from the corner, clear and undo.
 */
export function useSheet<T extends object>({
  enabled,
  box,
  grid,
  model,
  edits,
  editable,
  scrollTo,
}: {
  enabled: boolean;
  box: RefObject<HTMLDivElement | null>;
  grid: GridApi<T>;
  model: TableModel<T>;
  edits: Edits<T>;
  editable: boolean;
  /** Scroll until a row is rendered. */
  scrollTo: (id: Id) => void;
}) {
  const [store] = useState(createStore);
  /** Where the range would grow to when the corner is released. */
  const filling = useRef<Bounds | undefined>(undefined);

  function bounds(range = store.get().range): Bounds | undefined {
    if (!range) return undefined;
    const { visible, columns } = model;
    const at = positionsOf(visible as readonly Row<never>[]);
    const row = (id: Id) => at.get(String(id)) ?? -1;
    const column = (key: string) => columns.findIndex(({ id }) => id === key);
    const rows = [row(range.anchor[0]), row(range.head[0])];
    const cols = [column(range.anchor[1]), column(range.head[1])];
    if ([...rows, ...cols].includes(-1)) return undefined;
    return {
      top: Math.min(...rows),
      bottom: Math.max(...rows),
      left: Math.min(...cols),
      right: Math.max(...cols),
    };
  }

  /** Mark cells directly. Rendering every row for each step would lag. */
  function mark() {
    const body = box.current?.querySelector(":scope > table > tbody");
    if (!body) return;
    const area = bounds();
    const growth = filling.current;
    const several =
      !!area && (area.top !== area.bottom || area.left !== area.right);
    const at = positionsOf(model.visible as readonly Row<never>[]);
    for (const row of body.children)
      for (const cell of row.children) {
        if (!(cell instanceof HTMLElement) || !cell.dataset.key) continue;
        const r = at.get(cell.dataset.row!) ?? -1;
        const c = model.columns.findIndex(({ id }) => id === cell.dataset.key);
        const on = !!area && inside(area, r, c);
        const edge = on
          ? (r === area.top ? "t" : "") +
            (r === area.bottom ? "b" : "") +
            (c === area.left ? "l" : "") +
            (c === area.right ? "r" : "")
          : "";
        const corner = on && editable && r === area.bottom && c === area.right;
        set(cell, "range", on && several ? "" : undefined);
        set(cell, "edge", (several && edge) || undefined);
        set(cell, "corner", corner ? "" : undefined);
        set(
          cell,
          "fill",
          !on && growth && inside(growth, r, c) ? "" : undefined,
        );
      }
  }

  function select(range: Range | undefined, skipped?: number) {
    store.set(range, skipped);
    mark();
  }

  function reveal([id, key]: Cell) {
    const scroller = box.current;
    if (!scroller) return;
    const find = () =>
      scroller.querySelector<HTMLElement>(
        `:scope > table > tbody > tr > td[data-row="${CSS.escape(String(id))}"][data-key="${CSS.escape(key)}"]`,
      );
    if (!find()) scrollTo(id);
    find()?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function cells(area: Bounds) {
    return model.visible
      .slice(area.top, area.bottom + 1)
      .map((row) =>
        model.columns
          .slice(area.left, area.right + 1)
          .map((field) => ({ row, field })),
      );
  }

  /** Keep the changes a cell accepts and count the others. */
  function change(
    wanted: readonly {
      row: Row<T>;
      field: GridField<T>;
      read: () => { value: unknown } | undefined;
    }[],
  ) {
    const changes: CellChange<T>[] = [];
    let skipped = 0;
    for (const { row, field, read } of wanted) {
      const next = permission(field, row.data).allowed ? read() : undefined;
      if (!next) skipped++;
      else if (!Object.is(next.value, field.read(row.data)))
        changes.push({ id: row.id, field, value: next.value });
    }
    edits.apply(changes);
    return skipped;
  }

  function copy() {
    const area = bounds();
    if (!area) return undefined;
    return toTsv(
      cells(area).map((row) =>
        row.map(({ row, field }) => cellText(field, row.data)),
      ),
    );
  }

  function clear() {
    const area = bounds();
    if (!area || !editable) return;
    const skipped = change(
      cells(area)
        .flat()
        .map(({ row, field }) => ({
          row,
          field,
          read: () => parseCell(field, row.data, ""),
        })),
    );
    select(store.get().range, skipped);
  }

  function paste(text: string) {
    const area = bounds();
    if (!area || !editable) return;
    const source = parseTsv(text);
    const height = source.length;
    const width = Math.max(...source.map((row) => row.length));
    const rows = area.bottom - area.top + 1;
    const columns = area.right - area.left + 1;
    // A larger range repeats the copied cells when they fit evenly.
    const repeat = rows % height === 0 && columns % width === 0;
    const target = {
      ...area,
      bottom: Math.min(
        model.visible.length - 1,
        area.top + (repeat ? rows : height) - 1,
      ),
      right: Math.min(
        model.columns.length - 1,
        area.left + (repeat ? columns : width) - 1,
      ),
    };
    const skipped = change(
      cells(target).flatMap((row, y) =>
        row.map(({ row, field }, x) => ({
          row,
          field,
          read: () =>
            parseCell(field, row.data, source[y % height][x % width] ?? ""),
        })),
      ),
    );
    select(rangeOf(target), skipped);
  }

  function rangeOf(area: Bounds): Range {
    const { visible, columns } = model;
    return {
      anchor: [visible[area.top].id, columns[area.left].id],
      head: [visible[area.bottom].id, columns[area.right].id],
    };
  }

  /** Continue the range into `target`, which shares one side with it. */
  function fill(target: Bounds) {
    const area = bounds();
    if (!area) return;
    const all = cells(target);
    const known = cells(area);
    const down = target.bottom > area.bottom;
    const up = target.top < area.top;
    const wanted: Parameters<typeof change>[0][number][] = [];
    const accept = (
      { row, field }: { row: Row<T>; field: GridField<T> },
      value: unknown,
    ) => ({
      row,
      field,
      read: () =>
        editorKind(field, value ?? field.read(row.data)) &&
        !field.column.validate?.(value, row.data)
          ? { value }
          : undefined,
    });

    if (down || up)
      for (let x = 0; x < known[0].length; x++) {
        const values = known.map((row) => row[x].field.read(row[x].row.data));
        const count = all.length - known.length;
        fillSeries(values, count, down ? 1 : -1).forEach((value, i) => {
          const y = down ? known.length + i : count - 1 - i;
          wanted.push(accept(all[y][x], value));
        });
      }
    else
      known.forEach((row, y) => {
        const right = target.right > area.right;
        const values = row.map(({ row, field }) => field.read(row.data));
        const count = all[y].length - row.length;
        fillSeries(values, count, right ? 1 : -1).forEach((value, i) => {
          const cell = all[y][right ? row.length + i : count - 1 - i];
          // Only columns of one kind can continue each other.
          if (cell.field.type === row[0].field.type)
            wanted.push(accept(cell, value));
        });
      });
    const skipped = change(wanted);
    select(rangeOf(target), skipped);
  }

  /** The fill area for a pointer position, along the longer direction. */
  function growth([id, key]: Cell): Bounds | undefined {
    const area = bounds();
    const to = bounds({ anchor: [id, key], head: [id, key] });
    if (!area || !to) return undefined;
    const vertical = Math.max(area.top - to.top, to.top - area.bottom, 0);
    const sideways = Math.max(area.left - to.left, to.left - area.right, 0);
    if (!vertical && !sideways) return undefined;
    return vertical >= sideways
      ? {
          ...area,
          top: Math.min(area.top, to.top),
          bottom: Math.max(area.bottom, to.top),
        }
      : {
          ...area,
          left: Math.min(area.left, to.left),
          right: Math.max(area.right, to.left),
        };
  }

  const api = {
    bounds,
    mark,
    select,
    reveal,
    clear,
    paste,
    copy,
    fill,
    growth,
  };
  const latest = useRef({ api, model, grid });
  // Rows come and go while scrolling, so every render marks them again.
  useBrowserLayoutEffect(() => {
    latest.current = { api, model, grid };
    if (enabled) mark();
  });

  useEffect(() => {
    const scroller = box.current;
    if (!enabled || !scroller) return;
    const own = () => latest.current.api;
    let drag: "range" | "fill" | undefined;

    /** The data cell of this table at an event, not one of a nested table. */
    function cellOf(target: EventTarget | null) {
      if (!(target instanceof Element)) return undefined;
      const cell = target.closest<HTMLElement>("td[data-key]");
      if (!cell || cell.closest(".sg-scroll") !== scroller) return undefined;
      const { visible } = latest.current.model;
      const at = positionsOf(visible as readonly Row<never>[]).get(
        cell.dataset.row!,
      );
      const row = at === undefined ? undefined : visible[at];
      return row && { cell, ref: [row.id, cell.dataset.key!] as Cell };
    }

    function down(event: PointerEvent) {
      const found = cellOf(event.target);
      if (!found || event.button !== 0 || event.pointerType === "touch") return;
      const { cell, ref } = found;
      const control = (event.target as Element).closest(
        "button, a, input, [role]",
      );
      // The cell has a role too, but only controls inside it take the pointer.
      if (control && control !== cell && cell.contains(control)) return;
      const box = cell.getBoundingClientRect();
      const { range } = store.get();
      if (
        cell.dataset.corner !== undefined &&
        (isRtl(cell) ? event.clientX - box.left : box.right - event.clientX) <
          9 &&
        box.bottom - event.clientY < 9
      ) {
        drag = "fill";
        event.preventDefault();
      } else if (event.shiftKey && range) {
        drag = "range";
        event.preventDefault();
        own().select({ anchor: range.anchor, head: ref });
      } else {
        drag = "range";
        own().select({ anchor: ref, head: ref });
      }
    }

    // Shift-click and the corner must not move the focus or select text.
    function press(event: MouseEvent) {
      if (drag === "fill" || (drag && event.shiftKey)) event.preventDefault();
    }

    function move(event: PointerEvent) {
      if (!drag) return;
      const area = scroller!.getBoundingClientRect();
      const near = (at: number, from: number, to: number) =>
        at < from + 24 ? -14 : at > to - 24 ? 14 : 0;
      scroller!.scrollBy(
        near(event.clientX, area.left, area.right),
        near(event.clientY, area.top, area.bottom),
      );
      // A scrollbar may lie on top of the cell.
      const under = document
        .elementsFromPoint(event.clientX, event.clientY)
        .find((element) => !element.closest(".sg-bar"));
      const found = cellOf(under ?? null);
      if (!found) return;
      if (drag === "fill") {
        filling.current = own().growth(found.ref);
        own().mark();
        return;
      }
      const { range } = store.get();
      if (
        range &&
        (range.head[0] !== found.ref[0] || range.head[1] !== found.ref[1])
      )
        own().select({ anchor: range.anchor, head: found.ref });
    }

    function up() {
      const target = filling.current;
      filling.current = undefined;
      if (drag === "fill" && target) own().fill(target);
      else if (drag) own().mark();
      drag = undefined;
    }

    function focus(event: FocusEvent) {
      const found = cellOf(event.target);
      if (!found || drag || event.target !== found.cell) return;
      own().select({ anchor: found.ref, head: found.ref });
    }

    function key(event: KeyboardEvent) {
      const found = cellOf(event.target);
      if (!found || event.target !== found.cell) return;
      const { range } = store.get();
      const { model, grid } = latest.current;
      const command = event.ctrlKey || event.metaKey;
      const letter = event.key.toLowerCase();
      const stop = () => {
        event.preventDefault();
        event.stopPropagation();
      };
      if (command && letter === "z") {
        stop();
        if (event.shiftKey) grid.redo();
        else grid.undo();
      } else if (command && letter === "y") {
        stop();
        grid.redo();
      } else if (command && letter === "a") {
        stop();
        const { visible, columns } = model;
        own().select({
          anchor: [visible[0].id, columns[0].id],
          head: [visible.at(-1)!.id, columns.at(-1)!.id],
        });
      } else if (command && letter === "d") {
        stop();
        const area = own().bounds();
        if (!area || area.top === area.bottom) return;
        // Copy the first row of the range over the rows below it.
        const [first] = parseTsv(own().copy()!);
        own().paste(
          toTsv(
            Array.from({ length: area.bottom - area.top + 1 }, () => first),
          ),
        );
      } else if (range && event.shiftKey && event.key.startsWith("Arrow")) {
        stop();
        const { visible, columns } = model;
        const row = visible.findIndex(({ id }) => id === range.head[0]);
        const column = columns.findIndex(({ id }) => id === range.head[1]);
        const step = (at: number, by: number, size: number) =>
          command
            ? by > 0
              ? size - 1
              : 0
            : Math.max(0, Math.min(size - 1, at + by));
        const by = /Up|Left/.test(logicalKey(event.key, found.cell)) ? -1 : 1;
        const vertical = /Up|Down/.test(event.key);
        const head: Cell = [
          visible[vertical ? step(row, by, visible.length) : row].id,
          columns[vertical ? column : step(column, by, columns.length)].id,
        ];
        own().select({ anchor: range.anchor, head });
        own().reveal(head);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        stop();
        own().clear();
      } else if (event.key === "Escape" && range) {
        own().select({ anchor: found.ref, head: found.ref });
      }
    }

    /** Clipboard events do not name the cell, so ask what has the focus. */
    function clipboard(event: ClipboardEvent) {
      const active = document.activeElement;
      const found = cellOf(active);
      if (!found || active !== found.cell || !event.clipboardData) return;
      if (event.type === "paste") {
        event.preventDefault();
        own().paste(event.clipboardData.getData("text/plain"));
        return;
      }
      const text = own().copy();
      if (text === undefined) return;
      event.preventDefault();
      event.clipboardData.setData("text/plain", text);
      if (event.type === "cut") own().clear();
    }

    const events = ["copy", "cut", "paste"] as const;
    scroller.addEventListener("pointerdown", down);
    scroller.addEventListener("mousedown", press);
    scroller.addEventListener("focusin", focus);
    scroller.addEventListener("keydown", key, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    for (const name of events) document.addEventListener(name, clipboard);
    return () => {
      scroller.removeEventListener("pointerdown", down);
      scroller.removeEventListener("mousedown", press);
      scroller.removeEventListener("focusin", focus);
      scroller.removeEventListener("keydown", key, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      for (const name of events) document.removeEventListener(name, clipboard);
    };
  }, [enabled, box, store]);

  return { store, bounds, cells, mark: () => enabled && mark() };
}

export type Sheet<T extends object> = ReturnType<typeof useSheet<T>>;

function set(element: HTMLElement, name: string, value: string | undefined) {
  if (value === undefined) delete element.dataset[name];
  else if (element.dataset[name] !== value) element.dataset[name] = value;
}

import { useMemo, useReducer, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { Id } from "@supergrid/core";
import type { Density, Settings } from "../types.js";
import { useBrowserLayoutEffect } from "./useBrowserLayoutEffect.js";

const ROW_HEIGHTS: Record<Density, number> = {
  compact: 28,
  default: 36,
  comfortable: 44,
  spacious: 56,
};
/** Rows ready on each side of the view. */
const OVERSCAN = 8;
/** The window moves in steps, so most scroll events render nothing. */
const STEP = 4;

/** The last index that passes a test which the first ones pass, or -1. */
function lastWhere(count: number, test: (index: number) => boolean) {
  let low = -1;
  let high = count - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (test(middle)) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * Where rows start. Nearly all rows have the same height, so this only keeps
 * the exceptions: their index and how much they and those before them add.
 */
function createOffsets(
  count: number,
  height: number,
  exceptions: readonly { index: number; size: number }[],
) {
  let sum = 0;
  const extra = exceptions.map(({ size }) => (sum += size - height));
  const before = (index: number) =>
    lastWhere(exceptions.length, (i) => exceptions[i].index < index);
  const of = (index: number) =>
    Math.min(index, count) * height + (extra[before(index)] ?? 0);
  return {
    of,
    /** The last row that starts at or before a position. */
    at: (position: number) =>
      Math.max(
        0,
        exceptions.length
          ? lastWhere(count, (index) => of(index) <= position)
          : Math.min(count - 1, Math.floor(position / height)),
      ),
  };
}

/** The settings of a virtual table, without its scroll position. */
export function virtualOptions(
  config: Settings["virtualized"],
  density: Density,
) {
  const options = typeof config === "object" ? config : {};
  return {
    enabled: !!config,
    height: options.height ?? 480,
    rowHeight: options.rowHeight ?? ROW_HEIGHTS[density],
  };
}
export type VirtualOptions = ReturnType<typeof virtualOptions>;

/**
 * Render only the rows near the viewport. Heights start as estimates and are
 * measured once rendered, so open details and wrapped text take real space.
 */
export function useVirtualRows(
  { enabled, height, rowHeight }: VirtualOptions,
  items: readonly unknown[],
  keyOf: (index: number) => string,
  /** Tells rows apart without creating a text for each of them. */
  idOf: (index: number) => Id,
  box: RefObject<HTMLDivElement | null>,
) {
  const top = useRef(0);
  const [, moved] = useReducer((count: number) => count + 1, 0);
  const [version, remeasured] = useReducer((count: number) => count + 1, 0);
  /** The usual height, and only the rows that differ from it. */
  const heights = useMemo(
    () => ({ usual: rowHeight, others: new Map<Id, number>() }),
    [rowHeight],
  );
  const count = items.length;

  const offsets = useMemo(() => {
    const exceptions = [];
    const { usual, others } = heights;
    for (let i = 0; i < count && exceptions.length < others.size; i++) {
      const size = others.get(idOf(i));
      if (size !== undefined) exceptions.push({ index: i, size });
    }
    return createOffsets(count, usual, exceptions);
  }, [items, count, heights, version]);

  function range() {
    if (!enabled) return { start: 0, end: count };
    const first = offsets.at(top.current) - OVERSCAN;
    const last = offsets.at(top.current + height) + 1 + OVERSCAN;
    return {
      start: Math.max(0, Math.floor(first / STEP) * STEP),
      end: Math.min(count, Math.ceil(last / STEP) * STEP),
    };
  }
  const { start, end } = range();

  function measure() {
    const scroller = box.current;
    const body = scroller?.querySelector(":scope > table > tbody");
    if (!scroller || !body) return;
    const found = new Map<string, number>();
    for (const row of body.children) {
      const key = (row as HTMLElement).dataset.item;
      // A row and its open details share a key.
      if (key !== undefined)
        found.set(
          key,
          (found.get(key) ?? 0) + row.getBoundingClientRect().height,
        );
    }
    const { others } = heights;
    // Content can make every row higher than estimated. That is no exception.
    const [size, ...rest] = found.values();
    if (
      !others.size &&
      rest.length > 3 &&
      Math.abs(size - heights.usual) >= 0.5 &&
      rest.every((other) => Math.abs(other - size) < 0.5)
    ) {
      heights.usual = size;
      remeasured();
      return;
    }
    let changed = false;
    let shift = 0;
    for (let index = start; index < end; index++) {
      const id = idOf(index);
      const size = found.get(keyOf(index));
      const known = others.get(id) ?? heights.usual;
      if (size === undefined || Math.abs(size - known) < 0.5) continue;
      if (Math.abs(size - heights.usual) < 0.5) others.delete(id);
      else others.set(id, size);
      changed = true;
      // Keep the rows in view still when one above them changes height.
      if (offsets.of(index + 1) <= scroller.scrollTop) shift += size - known;
    }
    if (!changed) return;
    if (shift) scroller.scrollTop += shift;
    remeasured();
  }

  /** Follow the scroll position. The new rows are there before it is painted. */
  function setTop(value: number) {
    top.current = value;
    const next = range();
    if (next.start !== start || next.end !== end) flushSync(moved);
  }

  const latest = useRef(measure);
  useBrowserLayoutEffect(() => {
    latest.current = measure;
    if (enabled) measure();
  });

  // Details can load or fold after the table itself has rendered.
  useBrowserLayoutEffect(() => {
    const body = box.current?.querySelector(":scope > table > tbody");
    if (!enabled || !body || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => latest.current());
    for (const row of body.children) observer.observe(row);
    return () => observer.disconnect();
  }, [enabled, box, items, start, end, version]);

  return {
    start,
    end,
    before: offsets.of(start),
    after: offsets.of(count) - offsets.of(end),
    offsetOf: offsets.of,
    setTop,
  };
}

import {
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import type { Entry } from "@supergrid/core";
import { useBrowserLayoutEffect } from "../../hooks/useBrowserLayoutEffect.js";
import {
  useVirtualRows,
  type VirtualOptions,
} from "../../hooks/useVirtualRows.js";

export type VirtualRows = ReturnType<typeof useVirtualRows>;

export const keyOfEntry = <T,>(item: Entry<T>) =>
  item.kind === "row" ? "row:" + item.row.id : "group:" + item.group.key;

const reduced = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  typeof Element.prototype.animate !== "function";

/**
 * The rows in view. Scrolling renders only this component, and rows that stay
 * in view keep their element, so React has nothing to do for them.
 */
export function TableBody<T extends object>({
  read,
  render,
  options,
  box,
  handle,
  onRender,
  glide,
  children,
}: {
  /**
   * The entries to show. A function, because in development React compares the
   * contents of props, and that takes seconds for a long list.
   */
  read: () => readonly Entry<T>[];
  render: (item: Entry<T>, key: string, first: boolean) => ReactElement;
  options: VirtualOptions;
  box: RefObject<HTMLDivElement | null>;
  handle: RefObject<VirtualRows | null>;
  /** Rows were added or removed. */
  onRender: () => void;
  /** Move rows to their new place when the order changes. */
  glide: boolean;
  /** Shown before the rows. */
  children?: ReactNode;
}) {
  const items = read();
  const virtual = useVirtualRows(
    options,
    items,
    (index) => keyOfEntry(items[index]),
    (index) => {
      const item = items[index];
      return item.kind === "row" ? item.row.id : keyOfEntry(item);
    },
    box,
  );
  const { start, end, before, after } = virtual;

  type Known = { item: Entry<T>; row: unknown; first: boolean };
  const cache = useRef({
    render,
    elements: new Map<string, Known & { element: ReactElement }>(),
  });
  const known =
    cache.current.render === render
      ? cache.current.elements
      : (new Map() as typeof cache.current.elements);
  const elements: typeof known = new Map();
  let first = true;
  for (let index = start; index < end; index++) {
    const item = items[index];
    const key = keyOfEntry(item);
    const isFirst = first && item.kind === "row";
    if (isFirst) first = false;
    const row = item.kind === "row" ? item.row : item.group;
    const old = known.get(key);
    elements.set(
      key,
      old && old.row === row && old.first === isFirst
        ? old
        : { item, row, first: isFirst, element: render(item, key, isFirst) },
    );
  }
  cache.current = { render, elements };

  useBrowserLayoutEffect(() => {
    handle.current = virtual;
    onRender();
  });

  /** Where each row in view was drawn the last time. */
  const places = useRef<{ items: unknown; tops: Map<string, number> }>({
    items,
    tops: new Map(),
  });
  useBrowserLayoutEffect(() => {
    const { items: old, tops } = places.current;
    const next = new Map<string, number>();
    if (glide) {
      let index = start;
      for (const key of elements.keys())
        next.set(key, virtual.offsetOf(index++));
      const body = box.current?.querySelector(":scope > table > tbody");
      // Among mostly new rows, the few that move would leave holes behind.
      const stayed = [...next.keys()].filter((key) => tops.has(key)).length;
      if (stayed < next.size * 0.8) tops.clear();
      if (body && tops.size && old !== items && !reduced())
        for (const row of body.children) {
          const key = (row as HTMLElement).dataset.item;
          const from = key === undefined ? undefined : tops.get(key);
          if (from === undefined || from === next.get(key!)) continue;
          row.animate(
            [
              { transform: `translateY(${from - next.get(key!)!}px)` },
              { transform: "none" },
            ],
            { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
          );
        }
    }
    places.current = { items, tops: next };
  });

  return (
    <tbody>
      {children}
      {start > 0 && <tr aria-hidden="true" style={{ height: before }} />}
      {[...elements.values()].map(({ element }) => element)}
      {end < items.length && (
        <tr aria-hidden="true" style={{ height: after }} />
      )}
    </tbody>
  );
}

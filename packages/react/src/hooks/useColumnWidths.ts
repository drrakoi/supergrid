import type { RefObject } from "react";
import { useBrowserLayoutEffect } from "./useBrowserLayoutEffect.js";

/** Room for text that is a little longer than what was measured. */
const SLACK = 6;

/**
 * Hold the column widths of a virtual table. Otherwise every row that scrolls
 * in or changes could move all columns. Text that is longer is cut off, and its
 * tooltip shows all of it.
 */
export function useColumnWidths(
  box: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  /** Changes when the columns or what they show does. */
  dependencies: readonly unknown[],
) {
  useBrowserLayoutEffect(() => {
    const scroller = box.current;
    const table = scroller?.querySelector<HTMLTableElement>(":scope > table");
    const group = table?.querySelector(":scope > colgroup");
    if (!enabled || !scroller || !table || !group) return;
    const columns = Array.from(group.children) as HTMLElement[];
    const cells = Array.from(
      table.querySelectorAll<HTMLElement>(":scope > thead > tr:last-child > *"),
    );
    if (cells.length !== columns.length) return;

    // What each column needs, before it gets a share of the space left over.
    table.style.width = "max-content";
    const flexible = cells.map(
      (cell) => !cell.matches(".sg-utility, .sg-folded, [data-clipped]"),
    );
    const natural = cells.map(
      (cell, i) =>
        Math.ceil(cell.getBoundingClientRect().width) +
        (flexible[i] ? SLACK : 0),
    );
    table.style.width = "";
    const needed = natural.reduce((sum, width) => sum + width, 0);
    const growing = natural.reduce(
      (sum, width, i) => sum + (flexible[i] ? width : 0),
      0,
    );

    function share() {
      const spare = Math.max(0, scroller!.clientWidth - needed);
      columns.forEach((column, i) => {
        const extra = flexible[i] ? (spare * natural[i]) / growing : 0;
        column.style.width = natural[i] + extra + "px";
      });
      table!.style.minWidth = needed + "px";
    }
    share();
    table.dataset.fixed = "";
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(share);
    observer?.observe(scroller);
    return () => {
      observer?.disconnect();
      delete table.dataset.fixed;
      table.style.minWidth = "";
      for (const column of columns) column.style.width = "";
    };
  }, [box, enabled, ...dependencies]);
}

import type { RefObject } from "react";
import type { Pin } from "../config/fields.js";
import { useBrowserLayoutEffect } from "./useBrowserLayoutEffect.js";

/** Pinned columns may cover this share of the table before they let go. */
const MAX_PINNED = 0.65;

/** Mark which sides have content scrolled out of view, for the edge shadows. */
export function markScroll(scroller: HTMLElement) {
  const { scrollWidth, clientWidth } = scroller;
  // Counts down from zero from right to left.
  const scrollLeft = Math.abs(scroller.scrollLeft);
  scroller.toggleAttribute("data-more-left", scrollLeft > 0);
  scroller.toggleAttribute(
    "data-more-right",
    scrollLeft < scrollWidth - clientWidth - 1,
  );
}

/**
 * Position fixed columns. Only the header is measured, and body cells share its
 * offsets, including virtual rows.
 */
export function usePinnedColumns(
  box: RefObject<HTMLDivElement | null>,
  pins: readonly Pin[],
  /** Changes when columns with row controls are added or removed. */
  controls: string,
) {
  useBrowserLayoutEffect(() => {
    const scroller = box.current;
    const table = scroller?.querySelector<HTMLTableElement>(":scope > table");
    if (!scroller || !table) return;
    const cells = Array.from(
      table.querySelectorAll<HTMLElement>(
        ":scope > thead > tr:last-child > th[data-pin]",
      ),
    );
    const measure = () => {
      const widths = cells.map((cell) => cell.getBoundingClientRect().width);
      const offsets = { left: 0, right: 0 };
      for (const side of ["left", "right"] as const)
        for (let i = 0; i < cells.length; i++) {
          const index = side === "left" ? i : cells.length - 1 - i;
          const cell = cells[index];
          if (cell.dataset.pin !== side) continue;
          table.style.setProperty(
            "--sg-offset-" + cell.dataset.index,
            offsets[side] + "px",
          );
          offsets[side] += widths[index];
        }
      // On a small screen, fixed columns would leave no room for the others.
      const room = scroller.clientWidth * MAX_PINNED;
      const released = offsets.left > room;
      // Row names are worth more than totals, so the right side goes first.
      if (released) table.dataset.pinsReleased = "all";
      else if (offsets.left + offsets.right > room)
        table.dataset.pinsReleased = "right";
      else delete table.dataset.pinsReleased;
      table.style.setProperty(
        "--sg-pinned-left",
        (released ? 0 : offsets.left) + "px",
      );
      table.style.setProperty(
        "--sg-pinned-right",
        (table.dataset.pinsReleased ? 0 : offsets.right) + "px",
      );
      markScroll(scroller);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const element of [scroller, table, ...cells])
      // Padding changes with the width of the table and moves the offsets too.
      observer.observe(element, { box: "border-box" });
    return () => observer.disconnect();
  }, [box, pins, controls]);
}

import { useEffect, useLayoutEffect, type RefObject } from "react";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

// Measure only the header. Body cells share its offsets, including virtual rows.
export function usePinnedColumns(
  box: RefObject<HTMLDivElement | null>,
  pins: readonly ("left" | "right" | undefined)[],
) {
  useBrowserLayoutEffect(() => {
    if (!pins.some(Boolean)) return;
    const table =
      box.current?.querySelector<HTMLTableElement>(":scope > table");
    if (!table) return;
    const cells = Array.from(
      table.querySelectorAll<HTMLElement>(":scope > thead > tr > th[data-pin]"),
    );
    if (!cells.length) return;
    const measure = () => {
      const widths = cells.map((cell) => cell.getBoundingClientRect().width);
      const offsets = { left: 0, right: 0 };
      for (const side of ["left", "right"] as const) {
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
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    cells.forEach((cell) => observer.observe(cell));
    return () => observer.disconnect();
  }, [box, pins]);
}

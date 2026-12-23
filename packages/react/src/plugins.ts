import type { Plugin } from "./types.js";

export const history = ({ limit = 100 } = {}): Plugin => ({
  limit: Math.max(0, limit),
});

export const grouping = (groupBy?: string): Plugin => ({ groupBy });

export const persistence = ({ key }: { key: string }): Plugin => ({
  setup(grid) {
    try {
      const value = localStorage.getItem(key);
      if (value) grid.setState(JSON.parse(value));
    } catch {}
    return grid.subscribe(() => {
      const { hidden, widths, pins, order } = grid.getState();
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ hidden, widths, pins, order }),
        );
      } catch {}
    });
  },
});

export const clipboard = (): Plugin => ({
  setup(grid, element) {
    function copy(e: ClipboardEvent) {
      if (
        !(e.target instanceof HTMLElement) ||
        e.target.closest(".sg-grid") !== element ||
        e.target.closest("input,textarea") ||
        window.getSelection()?.toString()
      )
        return;
      const cell = e.target.closest("td");
      if (cell && e.clipboardData) {
        e.clipboardData.setData("text/plain", cell.innerText);
        e.preventDefault();
      }
    }

    element.addEventListener("copy", copy);
    return () => element.removeEventListener("copy", copy);
  },
});

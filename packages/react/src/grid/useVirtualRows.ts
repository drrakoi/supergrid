import { useState } from "react";
import type { Density, Settings } from "../types.js";

const ROW_HEIGHTS: Record<Density, number> = {
  compact: 36,
  comfortable: 52,
  spacious: 66,
};

export function useVirtualRows(
  config: Settings["virtualized"],
  density: Density,
  count: number,
  hasExpanded: boolean,
) {
  const [top, setTop] = useState(0);
  const options = typeof config === "object" ? config : {};
  const height = options.height ?? 480;
  const rowHeight = options.rowHeight ?? ROW_HEIGHTS[density];
  const enabled = !!config;
  // Expanded rows have unknown heights, so render the whole page.
  const windowed = enabled && !hasExpanded;
  const start = windowed ? Math.max(0, Math.floor(top / rowHeight) - 4) : 0;
  const end = windowed
    ? Math.min(count, start + Math.ceil(height / rowHeight) + 10)
    : count;
  return { enabled, height, rowHeight, start, end, setTop };
}

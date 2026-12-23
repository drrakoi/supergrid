import { useState, type RefObject } from "react";
import type { Density } from "../types.js";
import { useBrowserLayoutEffect } from "./useBrowserLayoutEffect.js";

const fit = (width: number): Density =>
  width < 640 ? "compact" : width < 1100 ? "default" : "comfortable";

/** Choose a density from the width of the table, not of the window. */
export function useAutoDensity(
  root: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const [density, setDensity] = useState<Density>("default");
  useBrowserLayoutEffect(() => {
    const element = root.current;
    if (!enabled || !element) return;
    const measure = () => setDensity(fit(element.clientWidth));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [root, enabled]);
  return density;
}

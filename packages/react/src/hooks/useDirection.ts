import { useState, type RefObject } from "react";
import { useBrowserLayoutEffect } from "./useBrowserLayoutEffect.js";

export type Direction = "ltr" | "rtl";

export const isRtl = (element: Element) =>
  getComputedStyle(element).direction === "rtl";

const MIRRORED: Record<string, string> = {
  ArrowLeft: "ArrowRight",
  ArrowRight: "ArrowLeft",
};

/** The key as it would be from left to right, so ArrowRight means "next". */
export const logicalKey = (key: string, element: Element) =>
  MIRRORED[key] && isRtl(element) ? MIRRORED[key] : key;

/** The direction of the table, which follows the page unless it is set. */
export function useTextDirection(
  root: RefObject<HTMLElement | null>,
  chosen?: Direction,
): Direction {
  const [inherited, setInherited] = useState<Direction>("ltr");
  useBrowserLayoutEffect(() => {
    if (chosen) return;
    const read = () => {
      if (root.current) setInherited(isRtl(root.current) ? "rtl" : "ltr");
    };
    read();
    // Any element around the table can switch the direction.
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dir"],
      subtree: true,
    });
    return () => observer.disconnect();
  }, [root, chosen]);
  return chosen ?? inherited;
}

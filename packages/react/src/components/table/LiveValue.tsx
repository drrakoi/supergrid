import { useRef, useState, type ReactNode } from "react";
import type { Feed, Id } from "@supergrid/core";
import { useBrowserLayoutEffect } from "../../hooks/useBrowserLayoutEffect.js";
import { sameValue } from "../../hooks/useTableModel.js";
import type { Painter } from "../renderers/paint.js";
import { flash } from "./flash.js";

/** Tint a value for a moment: green when it rises, red when it falls. */
export function flashChange(
  element: HTMLElement,
  before: unknown,
  now: unknown,
) {
  const numbers = typeof now === "number" && typeof before === "number";
  flash(
    element,
    `var(--sg-${!numbers ? "accent" : now > before ? "success" : "danger"})`,
  );
}

/**
 * A cell of a feed. React draws it once, and each update then writes the new
 * value straight into it. Nothing else on the page has to run.
 */
export function LiveValue<T extends object>({
  feed,
  id,
  read,
  paint,
  highlight,
  children,
}: {
  feed: Feed<T>;
  id: Id;
  /** The current value of the cell. */
  read: () => unknown;
  paint: Painter;
  highlight?: boolean;
  /** The first version, for the server and until the first update. */
  children: ReactNode;
}) {
  const box = useRef<HTMLSpanElement>(null);
  // React must not update what `paint` has changed, so it keeps the first one.
  const [initial] = useState(children);
  const latest = useRef({
    read,
    paint,
    highlight,
    shown: undefined as unknown,
  });

  useBrowserLayoutEffect(() => {
    const value = read();
    latest.current = { read, paint, highlight, shown: value };
    if (box.current) paint(box.current, value);
  });

  useBrowserLayoutEffect(
    () =>
      feed.subscribeRow(id, () => {
        const { read, paint, highlight, shown } = latest.current;
        const value = read();
        if (!box.current || sameValue(shown, value)) return;
        latest.current.shown = value;
        paint(box.current, value);
        if (highlight) flashChange(box.current, shown, value);
      }),
    [feed, id],
  );

  return (
    <span ref={box} className="sg-live">
      {initial}
    </span>
  );
}

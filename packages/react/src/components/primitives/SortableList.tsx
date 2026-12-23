import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "./foundation.js";
import { useText } from "../../labels.js";

function moveItem(items: readonly string[], from: number, to: number) {
  const next = items.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** A list reordered by dragging a handle, or with arrow keys on the handle. */
export function SortableList({
  items,
  labels,
  onReorder,
  children,
}: {
  items: readonly string[];
  labels: ReadonlyMap<string, string>;
  onReorder: (items: string[]) => void;
  children: (id: string, handle: ReactNode) => ReactNode;
}) {
  const t = useText();
  const list = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | undefined>(undefined);
  const [drag, setDrag] = useState<{ id: string; order: readonly string[] }>();
  const [message, setMessage] = useState("");
  const order = drag?.order ?? items;

  // Moving a focused node in the DOM drops its focus.
  useLayoutEffect(() => {
    if (refocus.current === undefined) return;
    const index = items.indexOf(refocus.current);
    refocus.current = undefined;
    list.current
      ?.querySelectorAll<HTMLElement>("[data-sortable-handle]")
      [index]?.focus();
  }, [items]);

  function startDrag(id: string) {
    let current = items;
    setDrag({ id, order: current });

    // The handle itself moves in the DOM, so listen on the window.
    function move(event: PointerEvent) {
      const rows = Array.from(list.current?.children ?? []);
      const target = rows.findIndex((row) => {
        const box = row.getBoundingClientRect();
        return event.clientY >= box.top && event.clientY <= box.bottom;
      });
      const from = current.indexOf(id);
      if (target < 0 || target === from || target >= current.length) return;
      current = moveItem(current, from, target);
      setDrag({ id, order: current });
    }
    function stop(event: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      setDrag(undefined);
      if (event.type === "pointerup" && current !== items)
        onReorder(current.slice());
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  return (
    <>
      <div className="sg-sortable" ref={list}>
        {order.map((id, index) => {
          const label = labels.get(id) ?? id;
          return (
            <div
              key={id}
              className="sg-line"
              data-dragging={drag?.id === id || undefined}
            >
              {children(
                id,
                <IconButton
                  data-sortable-handle
                  className="sg-grip"
                  icon="drag"
                  label={t("Reorder {column}", { column: label })}
                  data-tip={t("Drag, or press the up and down arrow keys")}
                  onPointerDown={(event) => {
                    if (event.button === 0) startDrag(id);
                  }}
                  onKeyDown={(event) => {
                    const step =
                      event.key === "ArrowUp"
                        ? -1
                        : event.key === "ArrowDown"
                          ? 1
                          : 0;
                    if (!step) return;
                    event.preventDefault();
                    const to = index + step;
                    if (to < 0 || to >= items.length) return;
                    refocus.current = id;
                    onReorder(moveItem(items, index, to));
                    setMessage(
                      t("{column}, position {position} of {count}", {
                        column: label,
                        position: to + 1,
                        count: items.length,
                      }),
                    );
                  }}
                />,
              )}
            </div>
          );
        })}
      </div>
      <span className="sg-sr-only" aria-live="polite">
        {message}
      </span>
    </>
  );
}

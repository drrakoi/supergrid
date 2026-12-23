import { useRef, type RefObject } from "react";
import { useBrowserLayoutEffect } from "../../hooks/useBrowserLayoutEffect.js";
import { isRtl } from "../../hooks/useDirection.js";

type Axis = "x" | "y";

/** A thumb never gets too small to grab, however long the table is. */
const SHORTEST = 32;
/** How long the bars stay after the last scroll. */
const LINGER = 900;
/** Space between a bar and what it runs along. */
const GAP = 4;

/**
 * Scrollbars that float over the rows: below the header, above the totals and
 * between the fixed columns. The browser still does the scrolling, so wheel,
 * touch and keyboard feel native. These bars only show and drag its position.
 */
export function Scrollbars({ box }: { box: RefObject<HTMLElement | null> }) {
  const vertical = useRef<HTMLDivElement>(null);
  const horizontal = useRef<HTMLDivElement>(null);

  useBrowserLayoutEffect(() => {
    const scroller = box.current;
    const view = scroller?.parentElement;
    const table = scroller?.querySelector<HTMLTableElement>(":scope > table");
    const bars = { x: horizontal.current, y: vertical.current };
    if (!scroller || !view || !table || !bars.x || !bars.y) return;
    if (typeof ResizeObserver === "undefined") return;

    let frame = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    /** Free length of each track and how far its content can scroll. */
    const reach = { x: { track: 0, range: 0 }, y: { track: 0, range: 0 } };

    function place(
      axis: Axis,
      inset: { start: number; end: number },
      size: { view: number; content: number; at: number },
    ) {
      const bar = bars[axis]!;
      const thumb = bar.firstElementChild as HTMLElement;
      const range = size.content - size.view;
      const length = size.view - inset.start - inset.end;
      const visible = range > 1 && length > SHORTEST * 1.5;
      bar.hidden = !visible;
      if (!visible) return;
      const long = Math.max(SHORTEST, (length * size.view) / size.content);
      const track = length - long;
      reach[axis] = { track, range };
      bar.style.setProperty("--sg-from", inset.start + "px");
      bar.style.setProperty("--sg-to", inset.end + "px");
      thumb.style.setProperty("--sg-length", long + "px");
      // Safari reports positions beyond the ends while it bounces.
      const share = Math.min(1, Math.max(0, size.at / range));
      thumb.style.setProperty("--sg-at", track * share + "px");
    }

    function update() {
      frame = 0;
      const { clientHeight, clientWidth, scrollHeight, scrollWidth } =
        scroller!;
      const head = table!.tHead?.offsetHeight ?? 0;
      const foot = table!.tFoot?.offsetHeight ?? 0;
      const pinned = (side: string) =>
        parseFloat(table!.style.getPropertyValue("--sg-pinned-" + side)) || 0;
      view!.style.setProperty("--sg-head", head + "px");
      // Without a header or totals in the way, stay clear of the corners.
      const corner = parseFloat(getComputedStyle(scroller!).borderRadius) / 2;
      place(
        "y",
        { start: head + GAP, end: foot ? foot + GAP : corner || GAP },
        { view: clientHeight, content: scrollHeight, at: scroller!.scrollTop },
      );
      const ends = (side: string) => pinned(side) + GAP || corner;
      place(
        "x",
        {
          start: Math.max(ends("left"), corner || 0),
          end: Math.max(ends("right"), corner || 0),
        },
        {
          view: clientWidth,
          content: scrollWidth,
          at: Math.abs(scroller!.scrollLeft),
        },
      );
    }

    const plan = () => {
      frame ||= requestAnimationFrame(update);
    };

    function scrolled() {
      plan();
      if (idle === undefined) view!.dataset.scrolling = "";
      clearTimeout(idle);
      idle = setTimeout(() => {
        idle = undefined;
        delete view!.dataset.scrolling;
      }, LINGER);
    }

    /** Let one bar be dragged. A press beside the thumb jumps there first. */
    function listen(axis: Axis) {
      const bar = bars[axis]!;
      const thumb = bar.firstElementChild as HTMLElement;
      let grabbed = 0;

      /** Where the pointer is, counted from the start of the track. */
      function along(event: PointerEvent) {
        const track = bar.getBoundingClientRect();
        if (axis === "y") return event.clientY - track.top;
        return isRtl(scroller!)
          ? track.right - event.clientX
          : event.clientX - track.left;
      }

      function drag(event: PointerEvent) {
        const { track, range } = reach[axis];
        const to = ((along(event) - grabbed) / track) * range;
        if (axis === "y") scroller!.scrollTop = to;
        else scroller!.scrollLeft = isRtl(scroller!) ? -to : to;
      }

      function down(event: PointerEvent) {
        if (event.button !== 0) return;
        // Keeps the focus in the table and does not select text.
        event.preventDefault();
        const at = parseFloat(thumb.style.getPropertyValue("--sg-at"));
        const long = parseFloat(thumb.style.getPropertyValue("--sg-length"));
        grabbed = event.target === thumb ? along(event) - at : long / 2;
        bar.setPointerCapture(event.pointerId);
        bar.dataset.dragging = "";
        drag(event);
      }

      function move(event: PointerEvent) {
        if (bar.hasPointerCapture(event.pointerId)) drag(event);
      }

      function up() {
        delete bar.dataset.dragging;
      }

      // The bars lie beside the scrolling element, so pass the wheel on.
      function wheel(event: WheelEvent) {
        if (event.ctrlKey) return;
        event.preventDefault();
        const unit = event.deltaMode ? 16 : 1;
        scroller!.scrollBy(event.deltaX * unit, event.deltaY * unit);
      }

      bar.addEventListener("pointerdown", down);
      bar.addEventListener("pointermove", move);
      bar.addEventListener("lostpointercapture", up);
      bar.addEventListener("wheel", wheel, { passive: false });
      return () => {
        bar.removeEventListener("pointerdown", down);
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("lostpointercapture", up);
        bar.removeEventListener("wheel", wheel);
      };
    }

    const cleanups = [listen("x"), listen("y")];
    // Native bars stay until these can replace them.
    view.dataset.bars = "";
    update();
    scroller.addEventListener("scroll", scrolled, { passive: true });
    const observer = new ResizeObserver(plan);
    observer.observe(scroller);
    observer.observe(table);
    return () => {
      delete view.dataset.bars;
      delete view.dataset.scrolling;
      clearTimeout(idle);
      cancelAnimationFrame(frame);
      observer.disconnect();
      scroller.removeEventListener("scroll", scrolled);
      for (const cleanup of cleanups) cleanup();
    };
  }, [box]);

  return (
    <>
      <div className="sg-bar" data-axis="y" ref={vertical} hidden aria-hidden>
        <i />
      </div>
      <div className="sg-bar" data-axis="x" ref={horizontal} hidden aria-hidden>
        <i />
      </div>
    </>
  );
}

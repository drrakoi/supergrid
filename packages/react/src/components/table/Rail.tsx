import { useRef, useState } from "react";
import { isRtl } from "../../hooks/useDirection.js";
import { useBrowserLayoutEffect } from "../../hooks/useBrowserLayoutEffect.js";

interface Branch {
  y: number;
  /** Where the branch ends. From right to left, CSS mirrors the drawing. */
  to: number;
  active: boolean;
}

/** More branches than this read as noise, so one leads to the whole table. */
const MOST = 24;
const CURVE = 8;

const same = (a: object | undefined, b: object) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Dashed lines from a row to each row of its nested tables, as in a file tree.
 * Selected rows light up their own branch.
 */
export function Rail() {
  const svg = useRef<SVGSVGElement>(null);
  const [tree, setTree] = useState<{ x: number; branches: Branch[] }>();

  useBrowserLayoutEffect(() => {
    const host = svg.current?.parentElement;
    const toggle = host
      ?.closest("tr")
      ?.previousElementSibling?.querySelector(":scope > td > .sg-expander");
    if (!host || !toggle) return;
    let frame = 0;

    function measure() {
      frame = 0;
      const box = host!.getBoundingClientRect();
      const from = toggle!.getBoundingClientRect();
      const rtl = isRtl(host!);
      const start = ({ left, right }: DOMRect) =>
        Math.round(rtl ? box.right - right : left - box.left);
      const branches: Branch[] = [];
      for (const section of host!.querySelectorAll<HTMLElement>(
        ":scope > section:not([hidden])",
      )) {
        const scroller = section.querySelector<HTMLElement>(
          ":scope > .sg-grid > .sg-frame > .sg-scroll",
        );
        const target = (scroller ?? section).getBoundingClientRect();
        const rows = scroller
          ? [
              ...scroller.querySelectorAll<HTMLElement>(
                ":scope > table > tbody > tr[data-item]",
              ),
            ].filter((row) => !row.querySelector(":scope > .sg-details"))
          : [];
        const scrolls =
          !!scroller && scroller.scrollHeight > scroller.clientHeight + 1;
        if (rows.length && rows.length <= MOST && !scrolls)
          for (const row of rows) {
            const { top, height } = row.getBoundingClientRect();
            branches.push({
              y: Math.round(top + height / 2 - box.top),
              to: start(target),
              active: row.ariaSelected === "true",
            });
          }
        else
          branches.push({
            y: Math.round(
              target.top - box.top + Math.min(20, target.height / 2),
            ),
            to: start(target),
            active: false,
          });
      }
      const next = {
        x: Math.round(start(from) + from.width / 2),
        branches,
      };
      setTree((old) => (same(old, next) ? old : next));
    }

    const plan = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const size = new ResizeObserver(plan);
    size.observe(host);
    const content = new MutationObserver(plan);
    content.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-selected", "hidden", "data-expanded"],
    });
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      content.disconnect();
    };
  }, []);

  const { x = 0, branches = [] } = tree ?? {};
  const visible = branches.filter(({ to }) => to - x > CURVE + 4);
  const last = visible.at(-1);
  const lastActive = visible.filter(({ active }) => active).at(-1);
  return (
    <svg ref={svg} className="sg-rail" aria-hidden="true">
      {last && <path d={`M${x} 0V${last.y - CURVE}`} />}
      {lastActive && (
        <path data-active="" d={`M${x} 0V${lastActive.y - CURVE}`} />
      )}
      {visible.map(({ y, to, active }) => (
        <g key={y} data-active={active || undefined}>
          <path
            d={`M${x} ${y - CURVE}q0 ${CURVE} ${CURVE} ${CURVE}H${to - 6}`}
          />
          <circle cx={to - 3.5} cy={y} r="2.5" />
        </g>
      ))}
    </svg>
  );
}

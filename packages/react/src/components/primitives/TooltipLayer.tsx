import { useEffect, useRef, useState, type RefObject } from "react";

const DELAY = 450;
/** After one tooltip closes, the next opens at once for this long. */
const WARM = 300;

/** The whole text of a cell or heading, if some of it is cut off. */
function cutText(element: HTMLElement | null) {
  if (!element || element.querySelector("input, table")) return undefined;
  const cut = [element, ...element.querySelectorAll<HTMLElement>("small, b")]
    .filter((part) => part.clientWidth > 1)
    .some((part) => part.scrollWidth > part.clientWidth + 1);
  return (cut && element.innerText.trim()) || undefined;
}

/** Text that is cut off explains itself. Anything else uses `data-tip`. */
function tipFor(target: EventTarget | null, root: HTMLElement) {
  if (!(target instanceof Element)) return undefined;
  const label = target.closest<HTMLElement>(
    ".sg-table td, .sg-header-label, .sg-condition-value",
  );
  const tipped = target.closest<HTMLElement>("[data-tip]");
  const element = tipped ?? label;
  if (!element || element.closest(".sg-root") !== root) return undefined;
  const text = [cutText(label), tipped?.dataset.tip].filter(Boolean).join("\n");
  return text ? { element, text } : undefined;
}

/**
 * One tooltip for the whole table. Listening in one place keeps thousands of
 * cells free of tooltip components.
 */
export function TooltipLayer({
  root,
}: {
  root: RefObject<HTMLElement | null>;
}) {
  const bubble = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; element: HTMLElement }>();

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: HTMLElement | undefined;
    let closed = 0;

    function hide() {
      clearTimeout(timer);
      if (current?.isConnected) closed = Date.now();
      current = undefined;
      setTip(undefined);
    }

    function show(event: Event) {
      if (event instanceof PointerEvent && event.pointerType === "touch")
        return;
      const found = tipFor(event.target, host!);
      if (found?.element === current) return;
      const warm = Date.now() - closed < WARM;
      hide();
      if (!found) return;
      // A click focuses too, but only the keyboard asks for an explanation.
      if (event.type === "focusin" && !found.element.matches(":focus-visible"))
        return;
      current = found.element;
      timer = setTimeout(() => setTip(found), warm ? 60 : DELAY);
    }

    function key(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key.length === 1) hide();
    }

    host.addEventListener("pointerover", show);
    host.addEventListener("focusin", show);
    host.addEventListener("pointerleave", hide);
    host.addEventListener("focusout", hide);
    host.addEventListener("pointerdown", hide);
    host.addEventListener("keydown", key);
    host.addEventListener("scroll", hide, true);
    return () => {
      clearTimeout(timer);
      host.removeEventListener("pointerover", show);
      host.removeEventListener("focusin", show);
      host.removeEventListener("pointerleave", hide);
      host.removeEventListener("focusout", hide);
      host.removeEventListener("pointerdown", hide);
      host.removeEventListener("keydown", key);
      host.removeEventListener("scroll", hide, true);
    };
  }, [root]);

  useEffect(() => {
    const element = bubble.current;
    if (!tip || !element) return;
    if (!tip.element.isConnected) {
      setTip(undefined);
      return;
    }
    // The top layer keeps it above dialogs and out of any clipped area.
    element.showPopover?.();
    const target = tip.element.getBoundingClientRect();
    const own = element.getBoundingClientRect();
    const below = target.top < own.height + 14;
    const left = target.left + target.width / 2 - own.width / 2;
    element.style.top = `${below ? target.bottom + 6 : target.top - own.height - 6}px`;
    element.style.left = `${Math.max(8, Math.min(left, innerWidth - own.width - 8))}px`;
    element.dataset.placed = "";
  }, [tip]);

  return tip ? (
    <div
      // A new element per tip, so each one is placed before it shows.
      key={tip.text}
      ref={bubble}
      role="tooltip"
      popover="manual"
      className="sg-tip"
    >
      {tip.text}
    </div>
  ) : null;
}

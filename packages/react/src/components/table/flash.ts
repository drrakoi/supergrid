const last = new WeakMap<Element, number>();
const cache = new Map<string, Keyframe[]>();

/** Longer than the tint lasts, so a busy cell pulses instead of flickering. */
const GAP = 650;
const DURATION = 600;

function framesOf(color: string) {
  let frames = cache.get(color);
  if (!frames) {
    const tint = (share: number) =>
      `color-mix(in srgb, ${color} ${share}%, transparent)`;
    frames = [{ backgroundColor: tint(24) }, { backgroundColor: tint(0) }];
    cache.set(color, frames);
  }
  return frames;
}

let still: MediaQueryList | undefined;

/** Tint an element for a moment. Fast changes share one tint. */
export function flash(element: HTMLElement, color: string) {
  const now = performance.now();
  if (now - (last.get(element) ?? -GAP) < GAP) return;
  still ??= matchMedia("(prefers-reduced-motion: reduce)");
  if (still.matches) return;
  last.set(element, now);
  element.animate?.(framesOf(color), {
    duration: DURATION,
    easing: "ease-out",
  });
}

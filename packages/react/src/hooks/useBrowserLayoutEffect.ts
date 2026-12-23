import { useEffect, useLayoutEffect } from "react";

/** A layout effect that stays quiet during server rendering. */
export const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

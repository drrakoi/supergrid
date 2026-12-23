import { useEffect, useState } from "react";
import { parseViews, type NamedView } from "@supergrid/core";

function read(key: string | undefined) {
  if (!key || typeof window === "undefined") return [];
  try {
    return parseViews(localStorage.getItem(key));
  } catch {
    // Storage may be disabled.
    return [];
  }
}

/** Named views, kept in local storage when a key is given. */
export function useSavedViews(key: string | undefined) {
  const [views, setViews] = useState<NamedView[]>([]);

  // Load after mounting so server-rendered markup matches.
  useEffect(() => setViews(read(key)), [key]);

  function update(next: NamedView[]) {
    setViews(next);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage may be full or disabled. Views still work until reload.
    }
  }

  return {
    views,
    save: (item: NamedView) =>
      update([...views.filter((view) => view.name !== item.name), item]),
    remove: (name: string) =>
      update(views.filter((view) => view.name !== name)),
  };
}

import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import type { Feed, Id } from "@supergrid/core";

/** Renders one row again when it changes in the feed, and nothing else. */
export function LiveRow<T extends object>({
  feed,
  id,
  data,
  changes,
  children,
}: {
  feed: Feed<T>;
  id: Id;
  data: T;
  changes?: Partial<T>;
  children: (data: T) => ReactNode;
}) {
  const subscribe = useCallback(
    (listener: () => void) => feed.subscribeRow(id, listener),
    [feed, id],
  );
  const read = () => feed.getRow(id);
  const row = useSyncExternalStore(subscribe, read, read) ?? data;
  return children(changes ? { ...row, ...changes } : row);
}

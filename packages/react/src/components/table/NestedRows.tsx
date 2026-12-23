import { useContext, useEffect, useState, type ReactNode } from "react";
import { createGrid, type GridApi, type Id } from "@supergrid/core";
import { NestedContext } from "../../context.js";
import { Button, Skeleton } from "../primitives/foundation.js";
import { useText } from "../../labels.js";

function entry<K, V>(map: Map<K, V>, key: K, create: () => V) {
  let value = map.get(key);
  if (value === undefined) {
    value = create();
    map.set(key, value);
  }
  return value;
}

/** Load child rows and keep their table state while the parent row is closed. */
export function NestedRows<T extends object, C extends object>({
  name,
  parent,
  parentId,
  load,
  cache,
  pageSize,
  children,
}: {
  name: string;
  parent: T;
  parentId: Id;
  load: (
    parent: T,
    context: { signal: AbortSignal },
  ) => readonly C[] | Promise<readonly C[]>;
  cache?: boolean;
  pageSize?: number;
  children: (rows: readonly C[], grid: GridApi<C>) => ReactNode;
}) {
  const t = useText();
  const store = useContext(NestedContext);
  const [rows, setRows] = useState<readonly C[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cached = store.rows;
  const grid = entry(
    entry(store.grids, name, () => new Map<Id, GridApi<never>>()),
    parentId,
    () => createGrid<C>(pageSize) as unknown as GridApi<never>,
  ) as unknown as GridApi<C>;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const known = entry(cached, name, () => new Map());

    async function run() {
      try {
        const data =
          (known.get(parent) as readonly C[] | undefined) ??
          (await load(parent, { signal }));
        if (signal.aborted) return;
        if (cache) {
          if (known.size >= 50) known.delete(known.keys().next().value!);
          known.set(parent, data);
        }
        setRows(data);
        setFailed(false);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }

    void run();
    return () => controller.abort();
  }, [name, parent, load, cache, cached, attempt]);

  if (failed)
    return (
      <div className="sg-nested-status" role="alert">
        {t("Unable to load details")}
        <Button icon="refresh" onClick={() => setAttempt(attempt + 1)}>
          {t("Try again")}
        </Button>
      </div>
    );
  if (!rows)
    return (
      <div className="sg-nested-status" role="status">
        <Skeleton />
        <span className="sg-sr-only">{t("Loading…")}</span>
      </div>
    );
  return children(rows, grid);
}

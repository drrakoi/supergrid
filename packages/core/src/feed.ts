import { isIncomplete } from "./filtering.js";
import type { Arrangement, FeedIndex, Field, Id, Row } from "./types.js";

export type FeedUpdate<T> = readonly [Id, Partial<T>];

export interface Feed<T extends object> {
  /** Merge changes. They appear together on the next frame. */
  push: (updates: readonly FeedUpdate<T>[]) => void;
  /** Replace every row. */
  set: (rows: readonly T[]) => void;
  /** Hold updates back. They are merged and shown by `resume`. */
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
  getRow: (id: Id) => T | undefined;
  subscribeRow: (id: Id, listener: () => void) => () => void;
  /** Rows as of the last time the order was settled. */
  getSnapshot: () => readonly T[];
  subscribe: (listener: () => void) => () => void;
  /** Every row, always with its latest data. New only after `set`. */
  getRows: () => readonly Row<T>[];
  /** The matching rows in order, or undefined without a capable index. */
  arrange: (
    query: Arrangement,
    fields: ReadonlyMap<string, Field<T>>,
    searchable: readonly Field<T>[],
  ) => readonly Row<T>[] | undefined;
  /** A sum from the index, or undefined if it has none. */
  sum: (field: Field<T>, arranged: boolean) => number | undefined;
}

export interface FeedOptions<T extends object> {
  rowKey?: (row: T) => Id;
  /**
   * Milliseconds between new snapshots, which update sorting, filters and
   * totals. Cells update on every frame. Defaults to 1000.
   */
  settle?: number;
  /** Does the heavy work, such as `rustIndex()` from @supergrid/wasm. */
  index?: FeedIndex<T>;
}

/**
 * A row that reads its data when asked. Lists of rows stay the same while their
 * values change, so nothing has to be copied for an update.
 */
class LiveRow<T> implements Row<T> {
  /** Also serves as its own entry in the list a table shows. */
  readonly kind = "row";

  constructor(
    readonly id: Id,
    private readonly rows: readonly T[],
    private readonly at: number,
  ) {}

  get data() {
    return this.rows[this.at];
  }

  get row() {
    return this;
  }
}

/**
 * Rows that change many times per second. Each update reaches only the row it
 * belongs to, so the cost follows what is on screen and not the traffic.
 */
export function createFeed<T extends object>(
  initial: readonly T[],
  {
    rowKey = (row) => (row as { id: Id }).id,
    settle = 1000,
    index: store,
  }: FeedOptions<T> = {},
): Feed<T> {
  let rows = [...initial];
  let snapshot: readonly T[] = initial;
  let live: readonly LiveRow<T>[] = [];
  let index = new Map<Id, number>();
  let paused = false;
  let scheduled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Only the latest value of each cell is kept until the next frame. */
  let pending = new Map<Id, Partial<T>>();
  const watchers = new Map<Id, Set<() => void>>();
  const listeners = new Set<() => void>();

  function load() {
    live = rows.map((row, i) => new LiveRow(rowKey(row), rows, i));
    index = new Map(live.map(({ id }, i) => [id, i]));
    store?.load(rows);
  }

  function publish() {
    timer = undefined;
    snapshot = rows.slice();
    listeners.forEach((listener) => listener());
  }

  function flush() {
    scheduled = false;
    if (paused || !pending.size) return;
    const updates = pending;
    pending = new Map();
    for (const [id, patch] of updates) {
      const at = index.get(id);
      if (at === undefined) continue;
      rows[at] = { ...rows[at], ...patch };
      store?.update(at, patch);
    }
    for (const id of updates.keys())
      watchers.get(id)?.forEach((listener) => listener());
    if (listeners.size) timer ??= setTimeout(publish, settle);
  }

  function schedule() {
    if (scheduled || paused) return;
    scheduled = true;
    if (typeof requestAnimationFrame === "function")
      requestAnimationFrame(flush);
    else setTimeout(flush, 16);
  }

  load();
  // Tables that sorted without the index switch to it.
  store?.onReady?.(publish);

  return {
    push(updates) {
      for (const [id, patch] of updates)
        pending.set(id, { ...pending.get(id), ...patch });
      schedule();
    },
    set(next) {
      rows = [...next];
      load();
      pending.clear();
      clearTimeout(timer);
      publish();
      watchers.forEach((group) => group.forEach((listener) => listener()));
    },
    pause: () => {
      paused = true;
    },
    resume() {
      paused = false;
      schedule();
    },
    isPaused: () => paused,
    getRow(id) {
      const at = index.get(id);
      return at === undefined ? undefined : rows[at];
    },
    subscribeRow(id, listener) {
      let group = watchers.get(id);
      if (!group) watchers.set(id, (group = new Set()));
      group.add(listener);
      return () => {
        group.delete(listener);
        if (!group.size && watchers.get(id) === group) watchers.delete(id);
      };
    },
    getSnapshot: () => snapshot,
    getRows: () => live,
    arrange(query, fields, searchable) {
      const filters = query.filters.filter((rule) => !isIncomplete(rule));
      if (!query.sort && !filters.length && !query.search.trim()) return live;
      const order = store?.arrange({ ...query, filters }, fields, searchable);
      return order && Array.from(order, (at) => live[at]);
    },
    sum: (field, arranged) => store?.sum(field, arranged),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        clearTimeout(timer);
        timer = undefined;
      };
    },
  };
}

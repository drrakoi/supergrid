import type { GridApi } from "./controller.js";
import type { Id, State } from "./types.js";

export type CellRef = readonly [id: Id, column: string];

export interface Person {
  id: string;
  name: string;
  /** Any CSS color. */
  color: string;
}

export interface Presence {
  /** The focused cell. */
  cell?: CellRef | null;
  editing?: boolean;
}

export type Peer = Person & Presence;

/** Sends plain JSON to everyone else in the room, over any transport. */
export interface Channel {
  send: (message: RoomMessage) => void;
  subscribe: (listener: (message: RoomMessage) => void) => () => void;
}

/** Order of an edit: a counter, then the author to break ties. */
type Stamp = readonly [number, string];
/** Without a value, the cell went back to what the data says. */
type CellEdit = {
  id: Id;
  key: string;
  value?: unknown;
  reset?: boolean;
  at: Stamp;
};

export type RoomMessage =
  | { type: "hello"; from: Peer }
  | { type: "presence"; from: Peer }
  | {
      type: "edits";
      from: Peer;
      edits: readonly CellEdit[];
      /** Everything so far, sent to someone who just joined. */
      replay?: boolean;
    }
  | { type: "bye"; from: Peer };

export interface Room {
  getPeers: () => readonly Peer[];
  subscribe: (listener: () => void) => () => void;
  /** Tell the others where you are. */
  move: (presence: Presence) => void;
  /** Who changed a cell last, if it was someone else. */
  lastEdit: (id: Id, key: string) => { by: Peer; at: number } | undefined;
  leave: () => void;
}

const HEARTBEAT = 5000;
const newer = (a: Stamp, b: Stamp | undefined) =>
  !b || a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
const cellKey = (id: Id, key: string) => JSON.stringify([id, key]);

/**
 * Share edits and cursors of a grid. The last edit of each cell wins, in the
 * same order for everyone, so all copies end up equal.
 */
export function joinRoom<T extends object>(
  grid: GridApi<T>,
  channel: Channel,
  me: Person,
): Room {
  type Changes = State<T>["changes"];
  const peers = new Map<string, { peer: Peer; seen: number }>();
  const log = new Map<string, CellEdit>();
  const authors = new Map<string, { by: Peer; at: number }>();
  const listeners = new Set<() => void>();
  let list: readonly Peer[] = [];
  let self: Peer = { ...me };
  let clock = 0;
  let known: Changes = grid.getState().changes;
  let receiving = false;

  function publish() {
    list = [...peers.values()].map(({ peer }) => peer);
    listeners.forEach((listener) => listener());
  }

  /** Everything that differs from the last known edits, undo included. */
  function difference(changes: Changes) {
    const before = new Map(known);
    const after = new Map(changes);
    const edits: CellEdit[] = [];
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const old = (before.get(id) ?? {}) as Record<string, unknown>;
      const next = (after.get(id) ?? {}) as Record<string, unknown>;
      if (old === next) continue;
      for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
        const reset = !Object.hasOwn(next, key);
        if (!reset && Object.hasOwn(old, key) && Object.is(old[key], next[key]))
          continue;
        edits.push({
          id,
          key,
          at: [clock + 1, me.id],
          ...(reset ? { reset } : { value: next[key] }),
        });
      }
    }
    return edits;
  }

  const unwatch = grid.subscribe(() => {
    const { changes } = grid.getState();
    if (changes === known || receiving) return;
    const edits = difference(changes);
    known = changes;
    if (!edits.length) return;
    clock++;
    for (const edit of edits) {
      const key = cellKey(edit.id, edit.key);
      log.set(key, edit);
      authors.delete(key);
    }
    channel.send({ type: "edits", from: self, edits });
  });

  function receive(from: Peer, edits: readonly CellEdit[], replay?: boolean) {
    const fresh = edits.filter((edit) => {
      clock = Math.max(clock, edit.at[0]);
      const key = cellKey(edit.id, edit.key);
      if (!newer(edit.at, log.get(key)?.at)) return false;
      log.set(key, edit);
      if (!replay) authors.set(key, { by: from, at: Date.now() });
      return true;
    });
    if (!fresh.length) return;
    receiving = true;
    grid.receive(fresh);
    receiving = false;
    known = grid.getState().changes;
  }

  const stop = channel.subscribe((message) => {
    const { from } = message;
    if (from.id === me.id) return;
    if (message.type === "bye") {
      peers.delete(from.id);
      publish();
      return;
    }
    peers.set(from.id, { peer: from, seen: Date.now() });
    if (message.type === "hello") {
      channel.send({ type: "presence", from: self });
      if (log.size)
        channel.send({
          type: "edits",
          from: self,
          edits: [...log.values()],
          replay: true,
        });
    }
    if (message.type === "edits") receive(from, message.edits, message.replay);
    publish();
  });

  const timer = setInterval(() => {
    channel.send({ type: "presence", from: self });
    const limit = Date.now() - HEARTBEAT * 3;
    let gone = false;
    for (const [id, { seen }] of peers)
      if (seen < limit) gone = peers.delete(id);
    if (gone) publish();
  }, HEARTBEAT);

  // Edits made before joining count too, as the oldest ones.
  for (const [id, patch] of known)
    for (const [key, value] of Object.entries(patch))
      log.set(cellKey(id, key), { id, key, value, at: [0, me.id] });

  channel.send({ type: "hello", from: self });

  return {
    getPeers: () => list,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    move(presence) {
      const next = { ...self, ...presence };
      if (JSON.stringify(next) === JSON.stringify(self)) return;
      self = next;
      channel.send({ type: "presence", from: self });
    },
    lastEdit: (id, key) => authors.get(cellKey(id, key)),
    leave() {
      clearInterval(timer);
      unwatch();
      stop();
      channel.send({ type: "bye", from: self });
    },
  };
}

/** Connects the tabs of one browser. Useful for demos and tests. */
export function tabChannel(name: string): Channel & { close: () => void } {
  const channel = new BroadcastChannel(name);
  return {
    send: (message) => channel.postMessage(message),
    subscribe(listener) {
      const handle = ({ data }: MessageEvent<RoomMessage>) => listener(data);
      channel.addEventListener("message", handle);
      return () => channel.removeEventListener("message", handle);
    },
    close: () => channel.close(),
  };
}

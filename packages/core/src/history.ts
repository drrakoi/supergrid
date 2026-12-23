/** Undo and redo stacks of snapshots. */
export function createHistory<S>() {
  let past: S[] = [];
  let future: S[] = [];

  return {
    push(snapshot: S, limit: number) {
      past.push(snapshot);
      if (past.length > limit) past.shift();
      future = [];
    },
    undo(current: S) {
      const snapshot = past.pop();
      if (snapshot !== undefined) future.push(current);
      return snapshot;
    },
    redo(current: S) {
      const snapshot = future.pop();
      if (snapshot !== undefined) past.push(current);
      return snapshot;
    },
    /** Drop one step and rewrite the steps recorded after it. */
    remove(snapshot: S, rewrite: (later: S) => S) {
      const index = past.indexOf(snapshot);
      if (index >= 0)
        past = [...past.slice(0, index), ...past.slice(index + 1).map(rewrite)];
      future = future.map(rewrite);
    },
    /** Rewrite every step, so undo keeps what others changed meanwhile. */
    rewrite(change: (step: S) => S) {
      past = past.map(change);
      future = future.map(change);
    },
    clear() {
      past = [];
      future = [];
    },
  };
}

import { freeze, initial } from "./state.js";
import type { Binding, Id, Operator, State } from "./types.js";

const add = <T>(list: readonly T[], id: T) =>
  list.includes(id) ? list : [...list, id];

export function createGrid<T extends object>(size = 10) {
  const defaults = initial<T>(size);
  let state = defaults;
  let binding: Binding<T> | undefined;
  const listeners = new Set<() => void>();
  const past: State<T>["changes"][] = [];
  const future: typeof past = [];
  const getState = () => binding?.controlled ?? state;

  function setState(patch: Partial<State<T>>) {
    const next = freeze({ ...getState(), ...patch });
    if (!binding?.controlled) state = next;
    binding?.onChange?.(next);
    listeners.forEach((fn) => fn());
  }

  const rows = () => binding?.rows ?? [];
  const goToPage = (page: number) =>
    setState({ page: Math.max(1, Math.floor(page)) });

  function updateMany(ids: readonly Id[], patch: Partial<T>) {
    if (!ids.length) return;
    const changes = getState().changes;
    past.push(changes);
    if (past.length > (binding?.limit ?? 50)) past.shift();
    future.length = 0;
    const map = new Map(changes);
    for (const id of ids) map.set(id, { ...map.get(id), ...patch });
    setState({ changes: [...map], editing: null });
  }

  const selected = () => new Set(getState().selected);

  return {
    getState,
    setState,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    bind(b: Binding<T>) {
      binding = b;
      return () => {
        if (binding === b) binding = undefined;
      };
    },
    refresh: () => setState({ revision: getState().revision + 1 }),
    reset() {
      past.length = future.length = 0;
      setState({ ...defaults, revision: getState().revision + 1 });
    },
    search: (search: string) => setState({ search, page: 1 }),
    sort: (key: string, direction: "asc" | "desc") =>
      setState({ sort: { key, direction }, page: 1 }),
    filter: (key: string, operator: Operator, value: unknown) =>
      setState({
        page: 1,
        filters: [
          ...getState().filters.filter((f) => f.key !== key),
          { key, operator, value },
        ],
      }),
    clearFilters: () => setState({ filters: [], page: 1 }),
    select(id: Id, active = true) {
      const row = rows().find((r) => r.id === id);
      if (active && (!row || !binding?.allowed(row.data))) return;
      const list = getState().selected;
      setState({
        selected: active
          ? binding?.single
            ? [id]
            : add(list, id)
          : list.filter((i) => i !== id),
      });
    },
    selectAll() {
      const ids = rows()
        .filter((r) => binding?.allowed(r.data))
        .map((r) => r.id);
      setState({ selected: binding?.single ? ids.slice(0, 1) : ids });
    },
    clearSelection: () => setState({ selected: [] }),
    getSelectedRows() {
      const ids = selected();
      return rows()
        .filter((r) => ids.has(r.id))
        .map((r) => r.data);
    },
    expand: (id: Id) => setState({ expanded: add(getState().expanded, id) }),
    collapse: (id: Id) =>
      setState({ expanded: getState().expanded.filter((i) => i !== id) }),
    expandAll: () => setState({ expanded: rows().map((r) => r.id) }),
    collapseAll: () => setState({ expanded: [] }),
    hideColumn: (key: string) =>
      setState({ hidden: add(getState().hidden, key) }),
    showColumn: (key: string) =>
      setState({ hidden: getState().hidden.filter((k) => k !== key) }),
    pinColumn: (key: string, side: "left" | "right") =>
      setState({ pins: { ...getState().pins, [key]: side } }),
    resizeColumn: (key: string, width: number) =>
      setState({
        widths: { ...getState().widths, [key]: Math.max(40, width) },
      }),
    edit: (id: Id, key: string) => setState({ editing: [id, key] }),
    update: (id: Id, patch: Partial<T>) => updateMany([id], patch),
    updateMany,
    undo() {
      const changes = past.pop();
      if (changes) {
        future.push(getState().changes);
        setState({ changes });
      }
    },
    redo() {
      const changes = future.pop();
      if (changes) {
        past.push(getState().changes);
        setState({ changes });
      }
    },
    goToPage,
    nextPage: () => goToPage(getState().page + 1),
    previousPage: () => goToPage(getState().page - 1),
    scrollToRow: (id: Id) => binding?.focus(id),
    focusCell: (id: Id, key: string) => binding?.focus(id, key),
    export: (format: "csv" | "json") => binding?.export(format),
  };
}

export type GridApi<T extends object> = ReturnType<typeof createGrid<T>>;

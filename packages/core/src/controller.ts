import { createHistory } from "./history.js";
import { mergeIds, removeIds } from "./selection.js";
import { cycleSort, sortRules, toSort } from "./sorting.js";
import { freeze, initial } from "./state.js";
import type {
  Binding,
  ExportFormat,
  FilterRule,
  Id,
  Join,
  Operator,
  PinState,
  RowScope,
  SelectionScope,
  SortRule,
  State,
} from "./types.js";
import type { View } from "./views.js";

const add = <T>(list: readonly T[], id: T) =>
  list.includes(id) ? list : [...list, id];

export function createGrid<T extends object>(size = 10) {
  type Changes = State<T>["changes"];
  const defaults = initial<T>(size);
  let state = defaults;
  let binding: Binding<T> | undefined;
  const listeners = new Set<() => void>();
  const history = createHistory<Changes>();
  // Remote pages unload their rows. Keep the selected ones for bulk actions.
  const remembered = new Map<Id, T>();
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

  function scoped(scope: SelectionScope) {
    const filtered = binding?.filtered ?? rows();
    const source =
      scope === "all"
        ? rows()
        : scope === "filtered"
          ? filtered
          : (binding?.visible ?? filtered);
    return source.filter((row) => binding?.allowed(row.data));
  }

  function setSelected(selected: readonly Id[]) {
    const ids = new Set(selected);
    for (const id of remembered.keys()) if (!ids.has(id)) remembered.delete(id);
    for (const row of rows())
      if (ids.has(row.id)) remembered.set(row.id, row.data);
    setState({ selected });
  }

  /** Apply different patches to several rows as one undo step. */
  function applyEdits(edits: readonly (readonly [Id, Partial<T>])[]) {
    const before = getState().changes;
    if (!edits.length) return () => {};
    history.push(before, binding?.limit ?? 50);
    const previous = new Map(before);
    const map = new Map(before);
    for (const [id, patch] of edits) map.set(id, { ...map.get(id), ...patch });
    setState({ changes: [...map], editing: null });

    function restore(changes: Changes): Changes {
      const map = new Map(changes);
      for (const [id, patch] of edits) {
        const old = previous.get(id);
        const current: Partial<T> = { ...map.get(id) };
        for (const key of Object.keys(patch) as (keyof T)[]) {
          if (!Object.is(current[key], patch[key])) continue;
          if (old && Object.hasOwn(old, key)) current[key] = old[key];
          else delete current[key];
        }
        if (Object.keys(current).length) map.set(id, current);
        else map.delete(id);
      }
      return freezeChanges([...map]);
    }

    /**
     * Take the edits back, along with their undo step. Newer edits to the same
     * cells stay.
     */
    return () => {
      history.remove(before, restore);
      setState({ changes: restore(getState().changes) });
    };
  }

  const updateMany = (ids: readonly Id[], patch: Partial<T>) =>
    void applyEdits(ids.map((id) => [id, patch] as const));

  /** Merge edits made elsewhere. They are not part of your undo steps. */
  function receive(
    edits: readonly {
      id: Id;
      key: string;
      value?: unknown;
      reset?: boolean;
    }[],
  ) {
    const merge = (changes: Changes): Changes => {
      const map = new Map(changes);
      for (const { id, key, value, reset } of edits) {
        const patch = { ...map.get(id) } as Record<string, unknown>;
        if (reset) delete patch[key];
        else patch[key] = value;
        if (Object.keys(patch).length) map.set(id, patch as Partial<T>);
        else map.delete(id);
      }
      return freezeChanges([...map]);
    };
    history.rewrite(merge);
    setState({ changes: merge(getState().changes) });
  }

  function travel(changes: Changes | undefined) {
    if (changes) setState({ changes });
  }

  const closeCell = (id: Id) =>
    (getState().openCells ?? []).filter(([row]) => row !== id);

  const setSort = (rules: readonly SortRule[]) =>
    setState({ sort: toSort(rules), page: 1 });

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
      history.clear();
      remembered.clear();
      setState({ ...defaults, revision: getState().revision + 1 });
    },

    search: (search: string) => setState({ search, page: 1 }),
    sort: (key: string, direction: "asc" | "desc") =>
      setSort([{ key, direction }]),
    setSort,
    /** Cycle a column through ascending, descending and unsorted. */
    toggleSort(key: string, additive = false) {
      const rules = sortRules(getState().sort);
      setSort(
        cycleSort(
          additive ? rules : rules.filter((rule) => rule.key === key),
          key,
        ),
      );
    },
    /** Replace every filter on one column. */
    filter: (key: string, operator: Operator, value: unknown) =>
      setState({
        page: 1,
        filters: [
          ...getState().filters.filter((f) => f.key !== key),
          { key, operator, value },
        ],
      }),
    setFilters: (filters: readonly FilterRule[], join?: Join) =>
      setState({ page: 1, filters, join: join ?? getState().join }),
    clearFilters: () => setState({ filters: [], page: 1 }),
    /** Clear the search and every filter. */
    resetFilters: () =>
      setState({ filters: [], search: "", join: "and", page: 1 }),

    /** Pass null to stop grouping. */
    groupBy: (groupBy: string | null) =>
      setState({ groupBy, collapsed: [], page: 1 }),
    toggleGroup(key: string) {
      const collapsed = getState().collapsed ?? [];
      setState({
        collapsed: collapsed.includes(key)
          ? collapsed.filter((item) => item !== key)
          : [...collapsed, key],
      });
    },

    select(id: Id, active = true) {
      const row = rows().find((r) => r.id === id);
      if (active && (!row || !binding?.allowed(row.data))) return;
      const list = getState().selected;
      setSelected(
        active
          ? binding?.single
            ? [id]
            : add(list, id)
          : list.filter((i) => i !== id),
      );
    },
    /** Add rows to the selection. "all" covers every loaded row. */
    selectAll(scope: SelectionScope = "all") {
      const ids = scoped(scope).map((r) => r.id);
      setSelected(
        binding?.single ? ids.slice(0, 1) : mergeIds(getState().selected, ids),
      );
    },
    deselectAll(scope: SelectionScope = "all") {
      setSelected(
        removeIds(
          getState().selected,
          scoped(scope).map((r) => r.id),
        ),
      );
    },
    clearSelection: () => setSelected([]),
    /** Add or remove known ids, including rows that are not loaded. */
    selectMany: (ids: readonly Id[], active = true) =>
      setSelected(
        active
          ? mergeIds(getState().selected, ids)
          : removeIds(getState().selected, ids),
      ),
    /** Selected rows, including ones selected on pages that have unloaded. */
    getSelectedRows() {
      const loaded = new Map(rows().map((r) => [r.id, r.data]));
      return getState().selected.flatMap((id) => {
        const row = loaded.get(id) ?? remembered.get(id);
        return row ? [row] : [];
      });
    },

    expand: (id: Id) =>
      setState({
        expanded: add(getState().expanded, id),
        openCells: closeCell(id),
      }),
    collapse: (id: Id) =>
      setState({ expanded: getState().expanded.filter((i) => i !== id) }),
    expandAll: () => setState({ expanded: rows().map((r) => r.id) }),
    collapseAll: () => setState({ expanded: [], openCells: [] }),

    /** Show or hide the details of one cell. Each row has one open at most. */
    toggleCell(id: Id, key: string) {
      const open = getState().openCells?.some(
        ([row, column]) => row === id && column === key,
      );
      setState({
        expanded: getState().expanded.filter((row) => row !== id),
        openCells: open ? closeCell(id) : [...closeCell(id), [id, key]],
      });
    },
    unfoldColumn: (key: string) =>
      setState({ unfolded: add(getState().unfolded ?? [], key) }),

    hideColumn: (key: string) =>
      setState({ hidden: add(getState().hidden, key) }),
    showColumn: (key: string) =>
      setState({ hidden: getState().hidden.filter((k) => k !== key) }),
    /** Pass false to unpin, including columns pinned by their definition. */
    pinColumn: (key: string, side: PinState) =>
      setState({ pins: { ...getState().pins, [key]: side } }),
    resizeColumn: (key: string, width: number) =>
      setState({
        widths: { ...getState().widths, [key]: Math.max(40, width) },
      }),
    applyView: (view: Partial<View>) => setState({ ...view, page: 1 }),

    edit: (id: Id, key: string) => setState({ editing: [id, key] }),
    update: (id: Id, patch: Partial<T>) => updateMany([id], patch),
    updateMany,
    /** Apply a patch now. The returned function takes it back. */
    updateOptimistic: (id: Id, patch: Partial<T>) => applyEdits([[id, patch]]),
    applyEdits,
    receive,
    /** Treat the current values as saved. */
    markSaved: (changes: Changes = getState().changes) =>
      setState({ saved: changes }),
    /** Go back to the last saved values. Undo brings the edits back. */
    discard() {
      const { changes, saved = [] } = getState();
      if (changes === saved) return;
      history.push(changes, binding?.limit ?? 50);
      setState({ changes: saved, editing: null });
    },
    undo: () => travel(history.undo(getState().changes)),
    redo: () => travel(history.redo(getState().changes)),

    goToPage,
    nextPage: () => goToPage(getState().page + 1),
    previousPage: () => goToPage(getState().page - 1),
    scrollToRow: (id: Id) => binding?.focus(id),
    focusCell: (id: Id, key: string) => binding?.focus(id, key),
    export: (format: ExportFormat, scope: RowScope = "filtered") =>
      binding?.export(format, scope),
  };
}

function freezeChanges<C extends readonly (readonly [Id, object])[]>(
  changes: C,
) {
  for (const change of changes) {
    Object.freeze(change);
    Object.freeze(change[1]);
  }
  return Object.freeze(changes);
}

export type GridApi<T extends object> = ReturnType<typeof createGrid<T>>;

import { useMemo, useSyncExternalStore } from "react";
import {
  arrangeColumns,
  clampPage,
  facetCounts,
  groupedSort,
  groupEntries,
  groupRows,
  isIncomplete,
  orderColumns,
  paginate,
  processRows,
  withHeaders,
  type Feed,
  type Entry,
  type GridApi,
  type Id,
  type Query,
  type Row,
  type State,
} from "@supergrid/core";
import {
  columnTypes,
  createFields,
  createSearch,
  resolveColumns,
  type GridField,
} from "../config/fields.js";
import { options, resolvePagination } from "../config/resolve.js";
import { useText } from "../labels.js";
import type { ColumnOption, SearchOptions, SuperTableProps } from "../types.js";
import { useRemote, useSortEngine } from "./useRemote.js";

const ENGINE_TYPES = ["number", "currency", "decimal"];

export type FacetOption = ColumnOption & { count?: number };

/** Keep the same reference while the content is unchanged. */
function useStable<V>(value: V): V {
  const key = JSON.stringify(value);
  return useMemo(() => value, [key]);
}

const isFeed = <T extends object>(data: unknown): data is Feed<T> =>
  !!data && typeof data === "object" && "subscribeRow" in data;
const nothing = () => undefined;
const never = () => () => {};

/** Nothing to show: no value, no text or an empty list. */
const isBlank = (value: unknown) =>
  value == null || value === "" || (Array.isArray(value) && !value.length);

/** Objects such as the hours of a week are compared by content. */
export const sameValue = (a: unknown, b: unknown) =>
  Object.is(a, b) ||
  (!!a &&
    !!b &&
    typeof a === "object" &&
    typeof b === "object" &&
    JSON.stringify(a) === JSON.stringify(b));

type Edited<T> = Map<Id, { patch: Partial<T>; base: T; row: T }>;
const editedRows = new WeakMap<object, Edited<never>>();

/**
 * Each edited row as the data had it when the edit was made. Kept with the
 * controller, which outlives a nested table that is closed and opened again.
 */
function editedOf<T extends object>(grid: GridApi<T>) {
  let edited = editedRows.get(grid) as Edited<T> | undefined;
  if (!edited) {
    edited = new Map();
    editedRows.set(grid, edited as Edited<never>);
  }
  return edited;
}

/** Derive columns and visible rows from table props and controller state. */
export function useTableModel<T extends object, C extends object>(
  props: SuperTableProps<T, C>,
  grid: GridApi<T>,
  state: State<T>,
) {
  const t = useText();
  const { data, engine, rowKey, plugins, toolbar } = props;
  const pagination = resolvePagination(props.pagination);
  const infinite = pagination?.mode === "infinite";
  const source = typeof data === "function" ? data : undefined;
  const manual = !source && pagination?.rowCount !== undefined;
  /** The server filters, sorts and splits the rows. */
  const server = !!source || manual;

  const { page, size, sort, search } = state;
  const join = state.join ?? "and";
  // A half-finished filter must not send a request or reset the scroll position.
  const filters = useStable(state.filters.filter((f) => !isIncomplete(f)));
  const groupBy =
    (state.groupBy === undefined
      ? plugins?.find((plugin) => plugin.groupBy)?.groupBy
      : state.groupBy) ?? null;
  const query = useMemo<Query>(
    () => ({ page, size, sort, filters, join, search, groupBy }),
    [page, size, sort, filters, join, search, groupBy],
  );
  const remote = useRemote(
    source,
    query,
    state.revision,
    infinite,
    props.cache !== false,
  );
  const feed = isFeed<T>(data) ? data : undefined;
  // Rows of a feed always read their latest data. The table only has to render
  // again when new values can change which rows it shows, or where.
  const depends =
    !!sort ||
    !!search.trim() ||
    filters.length > 0 ||
    !!groupBy ||
    !!plugins?.length ||
    state.changes.length > 0 ||
    props.emptyColumns === "fold";
  const version = feed && (depends ? feed.getSnapshot : feed.getRows);
  const settled = useSyncExternalStore<unknown>(
    feed?.subscribe ?? never,
    version ?? nothing,
    version ?? nothing,
  );
  const raw =
    typeof data === "function"
      ? remote.rows
      : isFeed<T>(data)
        ? data.getSnapshot()
        : data;
  const draft =
    typeof props.editable === "object" && props.editable.mode === "draft";
  const edited = editedOf(grid);

  const idOffset = server && !infinite ? (page - 1) * size : 0;
  const rows = useMemo<readonly Row<T>[]>(() => {
    if (feed && !state.changes.length) return feed.getRows();
    const changes = new Map(state.changes);
    const saved = new Map(state.saved);
    const read =
      typeof rowKey === "function"
        ? rowKey
        : (row: T) => (row as Record<string, unknown>)[rowKey ?? "id"];
    return raw.map((row, index) => {
      const id = (read(row) as Id | undefined) ?? index + idOffset;
      const patch = changes.get(id);
      if (!patch) return { id, data: row };

      const known = edited.get(id);
      const base = { ...row };
      const data = { ...row };
      for (const key of Object.keys(patch) as (keyof T)[]) {
        const value = patch[key] as T[keyof T];
        if (known && Object.is(known.patch[key], value))
          base[key] = known.base[key];
        // Data that changed after a saved edit is newer than the edit.
        const settled = !draft || sameValue(saved.get(id)?.[key], value);
        if (!settled || feed || sameValue(row[key], base[key]))
          data[key] = value;
        // Once the data has the edit, any other value in it is newer.
        if (settled && sameValue(row[key], value)) base[key] = value;
      }
      edited.set(id, { patch, base, row });
      return { id, data };
    });
  }, [
    feed ? settled : raw,
    state.changes,
    state.saved,
    rowKey,
    idOffset,
    draft,
    feed,
    edited,
  ]);

  const sample = raw[0];
  const keys = useStable(props.columns ? undefined : Object.keys(sample ?? {}));
  const definitions = useMemo(
    () => resolveColumns(props.columns, sample),
    [props.columns, keys],
  );
  const types = useStable(columnTypes(definitions, sample));
  const fields = useMemo(
    () => createFields(definitions, types, t),
    [definitions, types, t],
  );
  const searchOptions = options<SearchOptions<T>>(
    toolbar ? toolbar.search : undefined,
    true,
  );
  const searchColumns = useStable(searchOptions?.columns);
  const searching = useMemo(
    () => createSearch(fields, searchColumns),
    [fields, searchColumns],
  );

  const engineField =
    engine && !server && !groupBy && sort && !sort.secondary?.length
      ? fields.find(
          (field) =>
            field.id === sort.key &&
            !field.compare &&
            ENGINE_TYPES.includes(field.type),
        )
      : undefined;
  const processed = useMemo(() => {
    if (server) return rows;
    if (feed && !state.changes.length && !groupBy) {
      const index = new Map(searching.fields.map((field) => [field.id, field]));
      const searchable = searching.keys.flatMap((key) => index.get(key) ?? []);
      const arranged = feed.arrange(query, index, searchable);
      if (arranged) return arranged;
    }
    return processRows(
      rows,
      searching.fields,
      {
        ...query,
        sort: engineField
          ? null
          : groupBy
            ? groupedSort(query.sort, groupBy)
            : query.sort,
      },
      searching.keys,
    );
  }, [
    rows,
    searching,
    query,
    server,
    engineField,
    groupBy,
    feed,
    feed && settled,
  ]);
  const sorted = useSortEngine(
    engine,
    processed,
    engineField,
    sort?.direction === "desc",
  );

  const list = sorted ?? processed;
  const total = source
    ? remote.total
    : (pagination?.rowCount ?? processed.length);
  const groupField = groupBy
    ? fields.find((field) => field.id === groupBy)
    : undefined;
  const entries = useMemo<Entry<T>[]>(
    () =>
      groupField
        ? groupEntries(groupRows(list, groupField), state.collapsed ?? [])
        : // Rows of a feed are their own entries, so there is nothing to create.
          list === feed?.getRows() || (list[0] && "kind" in list[0])
          ? (list as unknown as Entry<T>[])
          : list.map((row) => ({ kind: "row", row })),
    [list, groupField, state.collapsed, feed],
  );
  const paged = !!pagination && !server;
  // Collapsed groups take one line, so pages follow entries rather than rows.
  const lines = server ? total : groupField ? entries.length : total;
  const current = clampPage(page, lines, size);
  const items = useMemo(() => {
    const shown = paged ? paginate(entries, current, size, infinite) : entries;
    return groupField ? withHeaders(shown) : shown;
  }, [entries, paged, current, size, infinite, groupField]);
  const visible = useMemo(
    () =>
      (items as unknown) === list
        ? list
        : items.flatMap((item) => (item.kind === "row" ? [item.row] : [])),
    [items, list],
  );

  const order = useMemo(
    () =>
      orderColumns(
        fields.map((field) => field.id),
        state.order,
      ),
    [fields, state.order],
  );
  const { columns, pins } = useMemo(
    () =>
      arrangeColumns(fields, {
        hidden: state.hidden.filter(
          (id) =>
            fields.find((field) => field.id === id)?.column.hideable !== false,
        ),
        order: state.order,
        pins: state.pins,
      }),
    [fields, state.hidden, state.order, state.pins],
  );

  /** Rows with unsaved edits, next to their last saved version. */
  const drafts = useMemo(() => {
    const result = new Map<Id, { row: T; previous: T }>();
    if (!draft || state.changes === state.saved) return result;
    const saved = new Map(state.saved);
    for (const [id, patch] of state.changes) {
      // Edited rows can leave the page before they are saved.
      const original = edited.get(id)?.row;
      if (!original) continue;
      const row = { ...original, ...patch };
      const previous = { ...original, ...saved.get(id) };
      const keys = Object.keys(patch) as (keyof T)[];
      if (keys.some((key) => !sameValue(row[key], previous[key])))
        result.set(id, { row, previous });
    }
    return result;
  }, [draft, state.changes, state.saved, rows]);

  const fold = props.emptyColumns === "fold";
  // As a list of ids first, so the same result stays the same object.
  const foldedIds = useStable(
    useMemo(() => {
      if (!fold || !list.length) return [];
      const optional = columns.filter(({ column }, index) =>
        // Computed columns fill up while the user types in the others.
        column.foldable !== undefined
          ? column.foldable
          : column.key !== undefined &&
            column.hideable !== false &&
            !pins[index] &&
            !column.input &&
            !("update" in column && column.update),
      );
      return optional
        .filter(
          (field) =>
            !state.unfolded?.includes(field.id) &&
            list.every(({ data }) => isBlank(field.read(data))),
        )
        .map(({ id }) => id);
    }, [fold, list, columns, pins, state.unfolded]),
  );
  const folded = useMemo(() => new Set(foldedIds), [foldedIds]);

  /** Filter options with counts. Runs on demand because it scans every row. */
  function facet(field: GridField<T>): FacetOption[] {
    const counts = server
      ? new Map(Object.entries(remote.facets?.[field.id] ?? {}))
      : facetCounts(
          rows,
          searching.fields,
          searching.fields.filter((item) => searching.keys.includes(item.id)),
          query,
          field.id,
        );
    const known: readonly ColumnOption[] =
      field.options ??
      (server
        ? [...counts.keys()]
        : [
            ...facetCounts(
              rows,
              [field],
              [],
              { search: "", filters: [] },
              field.id,
            ).keys(),
          ].sort()
      ).map((value) => ({ label: value, value }));
    const counted = field.filter?.faceted && (!server || remote.facets);
    return known.map((option) => ({
      ...option,
      count: counted ? (counts.get(String(option.value)) ?? 0) : undefined,
    }));
  }

  const pending = !!props.loading || (!!source && remote.loading);
  /** A total from the feed's index, which is quicker than adding up rows. */
  function sumOf(field: GridField<T>) {
    if (!feed || groupBy || state.changes.length) return undefined;
    const narrowed = !!search.trim() || filters.length > 0;
    return feed.sum(field, narrowed);
  }

  return hideLists({
    query,
    feed,
    sumOf,
    drafts,
    /** Ids of empty columns that are shown as a strip. */
    folded,
    rows,
    fields,
    columns,
    pins,
    order,
    list,
    visible,
    /** Rows and group headers on this page, in display order. */
    items,
    entries,
    groupField,
    lines,
    total,
    facet,
    page: current,
    infinite,
    server,
    /** Whether infinite scrolling can load another page. */
    hasMore:
      infinite &&
      (server ? list.length < total : current * size < entries.length),
    /** Whether rows are split into pages in the browser. */
    paged: paged && !infinite,
    pagination,
    filtered: !!search.trim() || filters.length > 0,
    loading: pending && !rows.length,
    fetching: !!props.fetching || (pending && rows.length > 0),
    /** The rows on screen answer an earlier query and are being replaced. */
    stale: !!source && remote.loading && rows.length > 0 && !infinite,
    error: props.error ?? (source ? remote.error : undefined),
  });
}

/**
 * In development, React compares the contents of props to explain renders. With
 * lists of thousands of rows that freezes the page, so they are not enumerable.
 */
function hideLists<M extends object>(model: M): M {
  for (const key of ["rows", "list", "visible", "items", "entries"] as const)
    if (key in model) Object.defineProperty(model, key, { enumerable: false });
  return model;
}

export type TableModel<T extends object> = ReturnType<
  typeof useTableModel<T, object>
>;

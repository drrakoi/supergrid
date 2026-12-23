import { useMemo } from "react";
import {
  processRows,
  type Id,
  type Query,
  type SortRule,
  type State,
} from "@supergrid/core";
import { useRemote, useSortEngine } from "../data.js";
import type { Props } from "../types.js";
import { createFields, withSubtitles } from "./fields.js";

const ENGINE_TYPES = ["number", "currency", "decimal"];

/** Derive columns and visible rows from grid props and controller state. */
export function useGridModel<T extends object, C extends object>(
  props: Props<T, C>,
  state: State<T>,
) {
  const { data, engine, getRowId, pagination, plugins } = props;
  const { page, size, sort, filters, search } = state;
  const source = typeof data === "function" ? data : undefined;
  const infinite = pagination === "infinite";
  const query = useMemo<Query>(
    () => ({ page, size, sort, filters, search }),
    [page, size, sort, filters, search],
  );
  const remote = useRemote(
    source,
    query,
    state.revision,
    infinite,
    props.cache !== false,
  );
  const raw = typeof data === "function" ? remote.rows : data;

  const idOffset = source && !infinite ? (page - 1) * size : 0;
  const rows = useMemo(() => {
    const changes = new Map(state.changes);
    return raw.map((row, index) => {
      const id = getRowId?.(row) ?? (row as { id?: Id }).id ?? index + idOffset;
      return {
        id,
        data: changes.has(id) ? { ...row, ...changes.get(id) } : row,
      };
    });
  }, [raw, state.changes, getRowId, idOffset]);

  const sample = props.columns ? undefined : raw[0];
  const fields = useMemo(
    () => createFields(props.columns, sample),
    [props.columns, sample],
  );
  const searchFields = useMemo(() => withSubtitles(fields), [fields]);
  const searchKeys =
    typeof props.searchable === "object" ? props.searchable.fields : undefined;

  const engineField =
    engine && !source && sort && !sort.secondary?.length
      ? fields.find(
          (field) =>
            field.id === sort.key &&
            !field.compare &&
            ENGINE_TYPES.includes(field.column.type ?? ""),
        )
      : undefined;
  const group = plugins?.find((plugin) => plugin.groupBy)?.groupBy;
  const processed = useMemo(() => {
    if (source) return rows;
    const grouped: SortRule | null = group
      ? { key: group, direction: "asc" }
      : null;

    return processRows(
      rows,
      searchFields,
      { ...query, sort: engineField ? null : (query.sort ?? grouped) },
      searchKeys,
    );
  }, [rows, searchFields, query, source, engineField, group, searchKeys]);
  const sorted = useSortEngine(
    engine,
    processed,
    engineField,
    sort?.direction === "desc",
  );

  const list = sorted ?? processed;
  const total = source ? remote.total : list.length;
  const current = Math.min(page, Math.max(1, Math.ceil(total / size)));
  const visible =
    source || !pagination
      ? list
      : list.slice(infinite ? 0 : (current - 1) * size, current * size);

  const columns = useMemo(
    () =>
      fields
        .filter((field) => !state.hidden.includes(field.id))
        .sort((a, b) => state.order.indexOf(a.id) - state.order.indexOf(b.id)),
    [fields, state.hidden, state.order],
  );
  const pins = useMemo(
    () => columns.map(({ id, column }) => state.pins[id] ?? column.pinned),
    [columns, state.pins],
  );

  return {
    query,
    rows,
    fields,
    columns,
    pins,
    list,
    visible,
    total,
    page: current,
    infinite,
    /** Whether rows are split into pages in the browser. */
    paged: !!pagination && !source && !infinite,
    loading: !!props.loading || (!!source && remote.loading),
    error: source ? remote.error : undefined,
  };
}

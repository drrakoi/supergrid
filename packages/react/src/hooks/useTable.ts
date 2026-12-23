import {
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { pageCount, type Row } from "@supergrid/core";
import { display } from "../components/renderers/display.js";
import type { GridField } from "../config/fields.js";
import { resolveSelection } from "../config/resolve.js";
import { useGrid } from "../context.js";
import { downloadRows } from "../download.js";
import { createFormatters } from "../formatters.js";
import type { SuperTableProps } from "../types.js";
import { useTableModel } from "./useTableModel.js";

export type TableOptions<T extends object> = Pick<
  SuperTableProps<T>,
  | "data"
  | "columns"
  | "rowKey"
  | "grid"
  | "initialState"
  | "state"
  | "onStateChange"
  | "pagination"
  | "selection"
  | "toolbar"
  | "locale"
  | "currency"
  | "loading"
  | "fetching"
  | "error"
  | "cache"
>;

/**
 * Search, filters, sorting, pages and selection without any markup. Use it to
 * build cards, lists or your own table on the same columns and data.
 */
export function useTable<T extends object>(options: TableOptions<T>) {
  const { pagination, initialState, locale, currency } = options;
  const own = useGrid<T>(
    typeof pagination === "object" ? pagination.pageSize : undefined,
    initialState,
  );
  const grid = options.grid ?? own;
  const snapshot = useSyncExternalStore(
    grid.subscribe,
    grid.getState,
    grid.getState,
  );
  const state = options.state ?? snapshot;
  const model = useTableModel<T, object>(options, grid, state);
  const selection = resolveSelection(options.selection);
  const formatters = useMemo(
    () => createFormatters(locale, currency),
    [locale, currency],
  );

  useEffect(() =>
    grid.bind({
      controlled: options.state,
      onChange: options.onStateChange,
      rows: model.rows,
      filtered: model.list,
      visible: model.visible,
      allowed: selection?.allowed ?? (() => true),
      single: !!selection?.single,
      focus: () => {},
      export: (format, scope) =>
        downloadRows(
          scope === "selected"
            ? grid.getSelectedRows()
            : (scope === "all" ? model.rows : model.list).map(
                (row) => row.data,
              ),
          model.columns,
          "table",
          format,
        ),
    }),
  );

  return {
    grid,
    state,
    columns: model.columns,
    /** Rows on the current page. */
    rows: model.visible,
    /** Rows and group headers on the current page. */
    items: model.items,
    page: model.page,
    pageCount: pageCount(model.lines, state.size),
    total: model.total,
    filtered: model.filtered,
    loading: model.loading,
    fetching: model.fetching,
    error: model.error,
    /** Options of a column, with counts. */
    facet: model.facet,
    /** A value the way the table would show it. */
    render: (column: GridField<T>, row: Row<T>): ReactNode =>
      display(column, row.data, column.read(row.data), grid, formatters),
  };
}

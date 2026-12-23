import type { ReactNode } from "react";
import type { Id } from "@supergrid/core";
import { NestedRows } from "../components/table/NestedRows.js";
import type { Nested, Props, SuperTableProps, Theme } from "../types.js";

type RenderGrid = <C extends object>(props: Props<C>) => ReactNode;

function nested<T extends object, C extends object>(
  config: Nested<T, C>,
  name: string,
  theme: Theme | undefined,
  renderGrid: RenderGrid,
) {
  return (row: T, id: Id) => (
    <NestedRows
      key={name}
      name={name}
      parent={row}
      parentId={id}
      load={config.data}
      cache={config.cache}
      pageSize={
        typeof config.pagination === "object"
          ? config.pagination.size
          : undefined
      }
    >
      {(data, grid) =>
        renderGrid<C>({ grid, ...config, theme: config.theme ?? theme, data })
      }
    </NestedRows>
  );
}

function legacyDetails<T extends object, C extends object>(
  { details, childrenGrid, theme }: Props<T, C>,
  renderGrid: RenderGrid,
): SuperTableProps<T>["details"] {
  if (typeof details === "function") return (row) => details(row);
  if (details?.length)
    return details.map(({ grid, render, ...entry }) => ({
      ...entry,
      render: grid
        ? nested(grid, entry.label, theme, renderGrid)
        : render && ((row: T) => render(row)),
    }));
  return childrenGrid && nested(childrenGrid, "children", theme, renderGrid);
}

/** Translate the original `Grid` props. */
export function fromLegacy<T extends object, C extends object>(
  props: Props<T, C>,
  renderGrid: RenderGrid,
): SuperTableProps<T> {
  const {
    searchable,
    selectable,
    filterable,
    exportable,
    getRowId,
    toolbar,
    pagination,
    childrenGrid: _childrenGrid,
    details: _details,
    ...shared
  } = props;
  const search = toolbar?.search ?? searchable;

  return {
    ...shared,
    columnMenu: false,
    rowKey: getRowId,
    details: legacyDetails(props, renderGrid),
    selection: selectable && {
      ...(typeof selectable === "object" ? selectable : {}),
      toolbar: "inline",
    },
    pagination:
      pagination === "infinite"
        ? { mode: "infinite" }
        : typeof pagination === "object"
          ? { pageSize: pagination.size, pageSizes: pagination.sizes }
          : pagination,
    states: { empty: { title: "No results" } },
    toolbar: {
      title: toolbar?.title,
      description: toolbar?.description,
      refresh: toolbar?.refresh,
      fullscreen: toolbar?.fullscreen,
      actions: toolbar?.actions,
      export: toolbar?.export ?? exportable,
      search:
        !!search &&
        (typeof searchable === "object"
          ? {
              placeholder: searchable.placeholder,
              columns: searchable.fields,
              debounce: searchable.debounce,
            }
          : true),
      filters: !!(toolbar?.filters ?? filterable) && { mode: "advanced" },
      sort: !!toolbar?.sort && !!props.sortable && { multiple: true },
      view: !!(toolbar?.columns || toolbar?.density || toolbar?.views) && {
        columns: toolbar.columns,
        density: toolbar.density,
        savedViews: toolbar.views,
      },
    },
  };
}

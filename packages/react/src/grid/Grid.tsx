import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Id } from "@supergrid/core";
import { Actions } from "../features/actions.js";
import { createFormatters } from "../formatters.js";
import { IconContext } from "../icons/index.js";
import type { Density, Nested, Props, Theme } from "../types.js";
import { Button, PortalContext, Skeleton } from "../ui/foundation.js";
import { Aggregates } from "./Aggregates.js";
import { BodyRow } from "./BodyRow.js";
import { GridContext, useGrid } from "./context.js";
import { GridDetails } from "./Details.js";
import { downloadRows } from "./download.js";
import { HeaderRow } from "./HeaderRow.js";
import { Pagination } from "./Pagination.js";
import { GridToolbar } from "./Toolbar.js";
import { useGridModel } from "./useGridModel.js";
import { usePinnedColumns } from "./usePinnedColumns.js";
import { useVirtualRows } from "./useVirtualRows.js";

type NestedCache<T, C> = Map<T, readonly C[]>;

export function Grid<
  T extends object,
  C extends object = Record<string, unknown>,
>(input: Props<T, C>) {
  const config = useContext(GridContext);
  const props: Props<T, C> = {
    searchable: true,
    sortable: true,
    pagination: true,
    ...config,
    ...config.defaults,
    ...input,
  };
  const { actions, actionMode, details, plugins, slots = {} } = props;
  const pageOptions =
    typeof props.pagination === "object" ? props.pagination : {};
  const selection =
    typeof props.selectable === "object" ? props.selectable : {};

  const ownGrid = useGrid<T>(pageOptions.size);
  const grid = props.grid ?? ownGrid;
  const snapshot = useSyncExternalStore(
    grid.subscribe,
    grid.getState,
    grid.getState,
  );
  const state = props.state ?? snapshot;
  const model = useGridModel(props, state);
  const { columns, infinite, list, loading, pins, rows, total, visible } =
    model;

  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [chosenDensity, setDensity] = useState<Density>();
  const [saveFailed, setSaveFailed] = useState(false);
  const [tabs, setTabs] = useState(new Map<Id, number>());
  const density =
    (props.toolbar?.density ? chosenDensity : undefined) ??
    props.density ??
    "comfortable";

  const formatters = useMemo(
    () => createFormatters(props.locale, props.currency),
    [props.locale, props.currency],
  );
  const inheritedIcons = useContext(IconContext);
  const icons = useMemo(
    () =>
      props.icons ? { ...inheritedIcons, ...props.icons } : inheritedIcons,
    [props.icons, inheritedIcons],
  );
  const selected = useMemo(() => new Set(state.selected), [state.selected]);
  const expanded = useMemo(() => new Set(state.expanded), [state.expanded]);
  // Refreshing the grid replaces the caches used by nested tables.
  const childCache = useMemo<NestedCache<T, C>>(
    () => new Map(),
    [state.revision],
  );
  const tabCaches = useMemo<NestedCache<T, C>[]>(
    () => (Array.isArray(details) ? details.map(() => new Map()) : []),
    [details, state.revision],
  );

  const virtual = useVirtualRows(
    props.virtualized,
    density,
    visible.length,
    visible.some((row) => expanded.has(row.id)),
  );
  const { start, end, rowHeight } = virtual;

  usePinnedColumns(box, pins);

  useEffect(() => {
    if (infinite && state.page !== 1) return;
    virtual.setTop(0);
    box.current?.scrollTo(0, 0);
  }, [model.query, infinite]);

  function focusCell(id: Id, key?: string) {
    const index = list.findIndex((row) => row.id === id);
    if (index < 0) return;
    if (model.paged) grid.goToPage(1 + Math.floor(index / state.size));
    // Wait for the page, then for the virtual window, to render.
    requestAnimationFrame(() => {
      const offset = model.paged ? index % state.size : index;
      if (virtual.enabled) box.current?.scrollTo(0, offset * rowHeight);
      requestAnimationFrame(() => {
        const row = `td[data-row="${CSS.escape(String(id))}"]`;
        const column = key ? `[data-key="${CSS.escape(key)}"]` : "";
        const cell = box.current?.querySelector<HTMLElement>(row + column);
        cell?.scrollIntoView({ block: "nearest" });
        cell?.focus();
      });
    });
  }

  useEffect(() =>
    grid.bind({
      controlled: props.state,
      onChange: props.onStateChange,
      rows,
      allowed: (row) => !selection.disabled?.(row),
      single: selection.mode === "single",
      limit: plugins?.find((plugin) => plugin.limit != null)?.limit,
      focus: focusCell,
      export: (format) =>
        downloadRows(list, columns, props.id ?? "grid", format),
    }),
  );

  useEffect(() => {
    const cleanups = plugins?.map((plugin) =>
      plugin.setup?.(grid, root.current!),
    );
    return () => cleanups?.forEach((cleanup) => cleanup?.());
  }, [plugins, grid]);

  function slot(name: keyof typeof slots, fallback: ReactNode, row?: T) {
    const Slot = slots[name];
    return Slot ? (
      <Slot grid={grid} total={total} error={model.error} row={row} />
    ) : (
      fallback
    );
  }

  function loadMore() {
    if (infinite && visible.length < total && !loading && !model.error)
      grid.nextPage();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen();
  }

  function renderDetails(row: T, id: Id) {
    if (typeof details === "function") return details(row);
    if (details?.length)
      return (
        <GridDetails
          entries={details}
          parent={row}
          layout={props.detailsLayout}
          active={tabs.get(id) ?? 0}
          onSelect={(index) => setTabs((old) => new Map(old).set(id, index))}
          render={(entry, index) =>
            entry.grid ? (
              <NestedGrid
                config={entry.grid}
                parent={row}
                theme={props.theme}
                cache={tabCaches[index]}
              />
            ) : (
              entry.render?.(row)
            )
          }
        />
      );

    return (
      props.childrenGrid && (
        <NestedGrid
          config={props.childrenGrid}
          parent={row}
          theme={props.theme}
          cache={childCache}
        />
      )
    );
  }

  function renderStatus() {
    if (loading)
      return slot(
        "loading",
        <>
          <Skeleton />
          Loading…
        </>,
      );
    if (model.error)
      return slot(
        "error",
        <Button icon="refresh" onClick={grid.refresh}>
          Request failed. Retry
        </Button>,
      );
    return !visible.length && slot("empty", "No results");
  }

  const nested = !!(
    props.childrenGrid ||
    typeof details === "function" ||
    details?.length
  );
  const context =
    !!actions && (actionMode === "context" || actionMode === "hybrid");
  const menu = context || actionMode === "dropdown";
  const shared = { props, grid, state, columns, pins, nested, menu };

  return (
    <PortalContext.Provider value={root}>
      <IconContext.Provider value={icons}>
        <div
          ref={root}
          id={props.id}
          className={[
            "sg-root sg-grid",
            props.theme ?? "system",
            props.variant,
            density,
            props.className,
          ].join(" ")}
        >
          {slot(
            "toolbar",
            <GridToolbar
              props={props}
              grid={grid}
              state={state}
              rows={rows}
              selected={selected}
              fields={model.fields}
              filter={slot("filter", null)}
              density={density}
              setDensity={setDensity}
              fullscreen={toggleFullscreen}
            />,
          )}
          <div
            className="sg-scroll"
            ref={box}
            style={
              virtual.enabled
                ? ({
                    maxHeight: virtual.height,
                    "--sg-row-height": rowHeight + "px",
                  } as CSSProperties)
                : undefined
            }
            onScroll={({ currentTarget: element }) => {
              const { scrollTop, scrollHeight, clientHeight } = element;
              if (virtual.enabled) virtual.setTop(scrollTop);
              if (scrollHeight - clientHeight - scrollTop < 32) loadMore();
            }}
          >
            <table
              className="sg-table"
              aria-label={props.ariaLabel ?? props.toolbar?.title ?? "Data"}
            >
              <thead>
                {slot(
                  "header",
                  <HeaderRow {...shared} rows={rows} selected={selected} />,
                )}
              </thead>
              <tbody>
                {start > 0 && <tr style={{ height: start * rowHeight }} />}
                {visible.slice(start, end).map((row) => {
                  const open = expanded.has(row.id);
                  return (
                    <BodyRow
                      key={row.id}
                      {...shared}
                      row={row}
                      context={context}
                      formatters={formatters}
                      height={virtual.enabled ? rowHeight : undefined}
                      open={open}
                      selected={selected.has(row.id)}
                      actions={slot(
                        "actions",
                        <Actions
                          items={actions}
                          row={row.data}
                          menu={menu}
                          context={context}
                        />,
                        row.data,
                      )}
                      details={open && renderDetails(row.data, row.id)}
                      setSaveFailed={setSaveFailed}
                    />
                  );
                })}
                {end < visible.length && (
                  <tr style={{ height: (visible.length - end) * rowHeight }} />
                )}
              </tbody>
            </table>
          </div>
          <div className="sg-status" role="status">
            {saveFailed && "Save failed"}
            {renderStatus()}
          </div>
          {slot("footer", <Aggregates columns={columns} rows={list} />)}
          {props.pagination &&
            slot(
              "pagination",
              <Pagination
                page={model.page}
                pageSize={state.size}
                sizes={pageOptions.sizes}
                total={total}
                onPage={grid.goToPage}
                onSize={(size) => grid.setState({ size, page: 1 })}
                more={
                  infinite
                    ? { disabled: visible.length >= total, load: loadMore }
                    : undefined
                }
              />,
            )}
        </div>
      </IconContext.Provider>
    </PortalContext.Provider>
  );
}

function NestedGrid<T, C extends object>({
  config,
  parent,
  cache,
  theme,
}: {
  config: Nested<T, C>;
  parent: T;
  cache: NestedCache<T, C>;
  theme?: Theme;
}) {
  const [rows, setRows] = useState<readonly C[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const data =
          cache.get(parent) ?? (await config.data(parent, { signal }));
        if (signal.aborted) return;
        if (config.cache) {
          if (cache.size >= 50) cache.delete(cache.keys().next().value!);
          cache.set(parent, data);
        }
        setRows(data);
        setFailed(false);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }

    void load();
    return () => controller.abort();
  }, [parent, config, cache]);

  if (failed) return <span role="alert">Unable to load details</span>;
  if (!rows) return <>Loading…</>;
  return <Grid {...config} theme={config.theme ?? theme} data={rows} />;
}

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
import { DirectionProvider } from "@base-ui/react/direction-provider";
import {
  selectionStatus,
  type ExportFormat,
  type GridApi,
  type Id,
  type RowScope,
} from "@supergrid/core";
import { actionPin } from "../../config/fields.js";
import { options, resolveSelection } from "../../config/resolve.js";
import {
  GridContext,
  NestedContext,
  ParentContext,
  useGrid,
  type NestedStore,
} from "../../context.js";
import { downloadRows } from "../../download.js";
import { createFormatters } from "../../formatters.js";
import { useBrowserLayoutEffect } from "../../hooks/useBrowserLayoutEffect.js";
import { markScroll, usePinnedColumns } from "../../hooks/usePinnedColumns.js";
import { sameValue, useTableModel } from "../../hooks/useTableModel.js";
import { useColumnWidths } from "../../hooks/useColumnWidths.js";
import { virtualOptions } from "../../hooks/useVirtualRows.js";
import { useTextDirection } from "../../hooks/useDirection.js";
import { useAutoDensity } from "../../hooks/useAutoDensity.js";
import { TextContext, createTranslate, useText } from "../../labels.js";
import { Icon, IconContext } from "../../icons/index.js";
import type {
  DensityMode,
  ExportOptions,
  NestedTable,
  SuperTableProps,
  TableSelection,
} from "../../types.js";
import { Pagination } from "../pagination/Pagination.js";
import { Actions } from "../primitives/Actions.js";
import { Button, IconButton, PortalContext } from "../primitives/foundation.js";
import { SkeletonRows, StatePanel } from "../states/StatePanel.js";
import { SelectionBar } from "../toolbar/SelectionBar.js";
import { Toolbar, viewOptions } from "../toolbar/Toolbar.js";
import { GroupRow } from "./GroupRow.js";
import { NestedRows } from "./NestedRows.js";
import { FetchBar } from "./FetchBar.js";
import { Scrollbars } from "./Scrollbars.js";
import { DraftBar } from "./DraftBar.js";
import { LiveRow } from "./LiveRow.js";
import { RoomContext } from "./Peers.js";
import { SheetBar } from "./SheetBar.js";
import { TooltipLayer } from "../primitives/TooltipLayer.js";
import { permission, useEdits } from "../../hooks/useEdits.js";
import { useSheet } from "../../hooks/useSheet.js";
import { TableDetails } from "./TableDetails.js";
import { TableHeader } from "./TableHeader.js";
import { TableBody, keyOfEntry, type VirtualRows } from "./TableBody.js";
import { TotalsRow } from "./TotalsRow.js";
import { TableRow } from "./TableRow.js";

/** A data table for admin screens: search, filters, bulk actions and views. */
export function SuperTable<
  T extends object,
  C extends object = Record<string, unknown>,
>(input: SuperTableProps<T, C>) {
  const { theme, density, variant, locale, currency, labels, defaults } =
    useContext(GridContext);
  const parent = useContext(ParentContext);
  const inherited = { theme, density, variant, locale, currency };
  const props: SuperTableProps<T, C> = {
    ...inherited,
    ...(defaults && {
      theme: defaults.theme ?? theme,
      density: defaults.density ?? density,
      variant: defaults.variant ?? variant,
      locale: defaults.locale ?? locale,
      currency: defaults.currency ?? currency,
    }),
    // Tables in details follow the table around them.
    ...parent,
    ...input,
  };
  const own = input.labels ?? defaults?.labels ?? labels;
  const inheritedText = useText();
  const text = useMemo(
    () => (own ? createTranslate(own) : inheritedText),
    [own, inheritedText],
  );
  return (
    <TextContext.Provider value={text}>
      <Table {...props} />
    </TextContext.Provider>
  );
}

function Table<T extends object, C extends object>(
  props: SuperTableProps<T, C>,
) {
  const t = useText();
  const { actions, actionMode, details, plugins, slots = {} } = props;
  const initialSize =
    typeof props.pagination === "object"
      ? props.pagination.pageSize
      : undefined;
  const ownGrid = useGrid<T>(initialSize, props.initialState);
  const grid = props.grid ?? ownGrid;
  const snapshot = useSyncExternalStore(
    grid.subscribe,
    grid.getState,
    grid.getState,
  );
  const state = props.state ?? snapshot;
  const model = useTableModel(props, grid, state);
  const { columns, items, list, loading, pins, total, visible } = model;
  const selection = useMemo(
    () => resolveSelection(props.selection),
    [props.selection],
  );

  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const direction = useTextDirection(root, props.dir);
  const [chosenDensity, setDensity] = useState<DensityMode>();
  const edits = useEdits(props.editable, grid, state, model);
  const { failure, setFailure } = edits;
  const [tabs, setTabs] = useState(new Map<Id, number>());
  const mode =
    (viewOptions(props.toolbar)?.density ? chosenDensity : undefined) ??
    props.density ??
    "default";
  const fitted = useAutoDensity(root, mode === "auto");
  const density = mode === "auto" ? fitted : mode;
  const inherit = useMemo(
    () => ({ theme: props.theme, density }),
    [props.theme, density],
  );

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
  const [nestedGrids] = useState<NestedStore["grids"]>(() => new Map());
  // Refreshing the table reloads nested rows and keeps their table state.
  const nestedStore = useMemo<NestedStore>(
    () => ({ rows: new Map(), grids: nestedGrids }),
    [state.revision, nestedGrids],
  );

  const virtual = virtualOptions(props.virtualized, density);
  const { rowHeight } = virtual;
  /** The rows in view, which change without rendering the table. */
  const rowsInView = useRef<VirtualRows>(null);
  function scrollToRow(id: Id) {
    if (!virtual.enabled || !box.current || !rowsInView.current) return;
    const index = items.findIndex((item) => keyOfEntry(item) === "row:" + id);
    box.current.scrollTo(0, rowsInView.current.offsetOf(index));
    // The scroll event would render these rows too late to focus one.
    rowsInView.current.setTop(box.current.scrollTop);
  }
  const sheet = useSheet({
    enabled: !!props.ranges,
    box,
    grid,
    model,
    edits,
    editable: !!props.editable,
    scrollTo: scrollToRow,
  });
  const openCells = useMemo(() => new Map(state.openCells), [state.openCells]);

  const nested = typeof details === "function" || !!details?.length;
  const context =
    !!actions && (actionMode === "context" || actionMode === "hybrid");
  const menu = context || (actionMode ?? "dropdown") === "dropdown";
  const { feed, folded, groupField, drafts } = model;
  useColumnWidths(box, virtual.enabled && items.length > 0, [
    columns,
    pins,
    folded,
    density,
    formatters,
    state.widths,
    nested,
    !!selection,
    !!actions,
    menu,
  ]);
  usePinnedColumns(box, pins, [nested, !!selection, !!actions, menu].join());

  useEffect(() => {
    if (model.infinite && state.page !== 1) return;
    box.current?.scrollTo(0, 0);
    rowsInView.current?.setTop(0);
  }, [model.query, model.infinite]);

  // Before paint, so a disabled table is never focusable for a moment.
  useBrowserLayoutEffect(() => {
    // Set as a property because React 18 does not know the attribute.
    if (root.current) root.current.inert = !!props.disabled;
  }, [props.disabled]);

  function focusCell(id: Id, key?: string) {
    const index = model.entries.findIndex(
      (entry) => entry.kind === "row" && entry.row.id === id,
    );
    if (index < 0) {
      const closed = model.entries.find(
        (entry) =>
          entry.kind === "group" &&
          entry.group.rows.some((row) => row.id === id),
      );
      if (closed?.kind !== "group") return;
      grid.toggleGroup(closed.group.key);
      requestAnimationFrame(() => latest.current.focusCell(id, key));
      return;
    }
    if (model.paged) grid.goToPage(1 + Math.floor(index / state.size));
    // Wait for the page to render before looking for the row.
    requestAnimationFrame(() => {
      const scroller = box.current;
      if (!scroller) return;
      latest.current.scrollToRow(id);
      const row = `td[data-row="${CSS.escape(String(id))}"]`;
      const column = key ? `[data-key="${CSS.escape(key)}"]` : "";
      const cell = scroller.querySelector<HTMLElement>(row + column);
      cell?.scrollIntoView({ block: "nearest" });
      cell?.focus();
    });
  }

  const latestSave = useRef(edits.save);
  useEffect(() => {
    latestSave.current = edits.save;
  });

  const latest = useRef({ focusCell, scrollToRow });
  useEffect(() => {
    latest.current = { focusCell, scrollToRow };
  });

  function exportRows(format: ExportFormat, scope: RowScope) {
    const { onExport } =
      options<ExportOptions<T>>(
        props.toolbar ? props.toolbar.export : undefined,
      ) ?? {};
    if (onExport) {
      const { query } = model;
      void onExport({ format, scope, query, selected: state.selected, grid });
      return;
    }
    const rows =
      scope === "selected"
        ? grid.getSelectedRows()
        : (scope === "all" ? model.rows : list).map((row) => row.data);
    downloadRows(rows, columns, props.id ?? "grid", format);
  }

  useEffect(() =>
    grid.bind({
      controlled: props.state,
      onChange: props.onStateChange,
      rows: model.rows,
      filtered: list,
      visible,
      allowed: selection?.allowed ?? (() => true),
      single: !!selection?.single,
      limit: plugins?.find((plugin) => plugin.limit != null)?.limit,
      focus: focusCell,
      export: exportRows,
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

  function retry() {
    if (props.onRetry) void props.onRetry();
    else grid.refresh();
  }

  function loadMore() {
    if (model.hasMore && !loading && !model.fetching && !model.error)
      grid.nextPage();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen();
  }

  function renderDetails(row: T, id: Id) {
    if (typeof details === "function") return details(row, id);
    if (!details?.length) return null;
    return (
      <TableDetails
        entries={details}
        parent={row}
        layout={props.detailsLayout}
        active={tabs.get(id) ?? 0}
        onSelect={(index) => setTabs((old) => new Map(old).set(id, index))}
        render={(entry) =>
          entry.table ? (
            <ChildTable
              name={entry.label}
              config={entry.table}
              parent={row}
              parentId={id}
            />
          ) : (
            entry.render?.(row, id)
          )
        }
      />
    );
  }

  /** The details of one cell, such as the entries of one day. */
  function renderCell(row: T, id: Id) {
    const field = columns.find((item) => item.id === openCells.get(id));
    const entry = field?.column.details;
    if (!field || !entry) return null;
    return (
      <div className="sg-cell-details">
        <header>
          <strong>
            {entry.icon && <Icon name={entry.icon} />}
            {entry.label}
            {entry.count && (
              <span className="sg-count">{entry.count(row)}</span>
            )}
          </strong>
          <IconButton
            icon="close"
            label={t("Close")}
            onClick={() => {
              grid.toggleCell(id, field.id);
              focusCell(id, field.id);
            }}
          />
        </header>
        {entry.table ? (
          <ChildTable
            key={field.id}
            name={field.id + ":" + entry.label}
            config={entry.table}
            parent={row}
            parentId={id}
          />
        ) : (
          entry.render?.(row, id)
        )}
      </div>
    );
  }

  /** Whatever replaces the rows, if anything does. */
  function renderStatus() {
    const { states } = props;
    if (loading)
      return slot(
        "loading",
        <span className="sg-sr-only">{t("Loading…")}</span>,
      );
    if (model.error && !items.length)
      return slot(
        "error",
        <StatePanel
          icon="alert"
          title={t("Unable to load data")}
          description={t("Something went wrong.")}
          action={{ label: t("Try again"), icon: "refresh", onClick: retry }}
          {...states?.error}
        />,
      );
    if (items.length) return null;
    if (model.filtered)
      return slot(
        "noResults",
        slot(
          "empty",
          <StatePanel
            icon="noResults"
            title={t("No matching results")}
            description={t("Try adjusting your filters.")}
            action={{ label: t("Reset filters"), onClick: grid.resetFilters }}
            {...states?.noResults}
          />,
        ),
      );
    return slot(
      "empty",
      <StatePanel icon="empty" title={t("No data yet")} {...states?.empty} />,
    );
  }

  const shared = { props, grid, state, model, selection, nested, menu };
  const label =
    props.ariaLabel ?? (props.toolbar ? props.toolbar.title : undefined);

  const matching = selectionStatus(
    list,
    selected,
    selection?.allowed ?? (() => true),
  );
  const selectionBar = selection && (
    <SelectionBar
      grid={grid}
      state={state}
      actions={props.bulkActions}
      floating={selection.floating}
      label={label}
      query={model.query}
      total={total}
      loadIds={
        model.server && !selection.single ? selection.loadIds : undefined
      }
      matching={
        // A server table does not know the ids on pages it has not loaded.
        selection.single || model.server
          ? undefined
          : {
              count: matching.selectable,
              complete: matching.status === "all" || !matching.selectable,
            }
      }
    />
  );

  const patches = new Map(state.changes);
  const dirtyCells = [...model.drafts.values()].reduce(
    (count, { row, previous }) =>
      count +
      Math.max(
        1,
        model.fields.filter(
          (field) =>
            permission(field, row).allowed &&
            !sameValue(field.read(row), field.read(previous)),
        ).length,
      ),
    0,
  );

  const endPin = actionPin(pins, menu);
  const totals =
    !slots.footer &&
    list.length > 0 &&
    columns.some(({ column }) => column.aggregate);
  /** Rows that depend on more than their cells render on every update. */
  const wholeRows = !!(
    props.rowClassName ||
    actions ||
    typeof props.selection === "object"
  );
  function renderItem(
    item: (typeof items)[number],
    key: string,
    first: boolean,
  ) {
    if (item.kind === "group")
      return (
        <GroupRow
          key={key}
          item={key}
          group={item.group}
          field={groupField!}
          collapsed={item.collapsed}
          controls={Number(nested) + Number(!!selection)}
          hasActions={!!actions}
          actionPin={endPin}
          grid={grid}
          model={model}
          selection={selection}
          selected={selected}
          formatters={formatters}
        />
      );
    const { row } = item;
    const open = expanded.has(row.id);
    const cellOpen = openCells.has(row.id);
    const render = (data: T) => (
      <TableRow
        key={key}
        {...shared}
        item={key}
        row={data === row.data ? row : { id: row.id, data }}
        changes={feed && patches.get(row.id)}
        first={first}
        context={context}
        formatters={formatters}
        height={virtual.enabled ? rowHeight : undefined}
        open={open}
        selected={selected.has(row.id)}
        actions={slot(
          "actions",
          <Actions items={actions} row={data} menu={menu} context={context} />,
          data,
        )}
        details={
          open
            ? renderDetails(data, row.id)
            : cellOpen && renderCell(data, row.id)
        }
        setFailure={setFailure}
      />
    );
    return feed && (wholeRows || open || cellOpen) ? (
      <LiveRow
        key={key}
        feed={feed}
        id={row.id}
        data={row.data}
        changes={patches.get(row.id)}
      >
        {render}
      </LiveRow>
    ) : (
      render(row.data)
    );
  }
  // A new order of the same rows is no reason to render each of them again.
  const renderRow = useMemo(
    () => renderItem,
    [
      props,
      state,
      t,
      columns,
      pins,
      folded,
      groupField,
      drafts,
      feed,
      density,
      formatters,
      tabs,
      props.slots && total,
      groupField && list,
    ],
  );

  return (
    <DirectionProvider direction={direction}>
      <PortalContext.Provider value={root}>
        <IconContext.Provider value={icons}>
          <NestedContext.Provider value={nestedStore}>
            <ParentContext.Provider value={inherit}>
              <RoomContext.Provider value={props.room}>
                <div
                  ref={root}
                  id={props.id}
                  dir={props.dir}
                  data-dir={direction}
                  style={props.style}
                  className={[
                    "sg-root sg-grid",
                    props.theme ?? "system",
                    props.variant,
                    density,
                    props.className,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-disabled={props.disabled || undefined}
                  data-ranges={props.ranges ? "" : undefined}
                  onKeyDown={(event) => {
                    const save =
                      (event.ctrlKey || event.metaKey) &&
                      event.key.toLowerCase() === "s";
                    if (!save || !edits.draft || event.defaultPrevented) return;
                    // The nearest table with drafts saves, not every one around it.
                    event.preventDefault();
                    const { activeElement } = document;
                    // Leaving an open editor adds its text to the drafts first.
                    if (activeElement instanceof HTMLInputElement)
                      activeElement.blur();
                    requestAnimationFrame(() => void latestSave.current());
                  }}
                >
                  {slot(
                    "toolbar",
                    <Toolbar
                      props={props}
                      grid={grid}
                      state={state}
                      model={model}
                      formatters={formatters}
                      filterSlot={slot("filter", null)}
                      density={mode}
                      setDensity={setDensity}
                      fullscreen={toggleFullscreen}
                    />,
                  )}
                  {!selection?.floating && selectionBar}
                  <div className="sg-frame">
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
                        const { scrollTop, scrollHeight, clientHeight } =
                          element;
                        markScroll(element);
                        if (virtual.enabled)
                          rowsInView.current?.setTop(scrollTop);
                        if (scrollHeight - clientHeight - scrollTop < 32)
                          loadMore();
                      }}
                    >
                      <table
                        className="sg-table"
                        role={props.ranges ? "grid" : undefined}
                        aria-label={label ?? t("Data")}
                        aria-busy={loading || model.fetching}
                        data-stale={model.stale ? "" : undefined}
                      >
                        {virtual.enabled && (
                          <colgroup>
                            {Array.from({
                              length:
                                columns.length +
                                Number(nested) +
                                Number(!!selection) +
                                Number(!!actions),
                            }).map((_, index) => (
                              <col key={index} />
                            ))}
                          </colgroup>
                        )}
                        <thead>
                          {slot(
                            "header",
                            <TableHeader {...shared} selected={selected} />,
                          )}
                        </thead>
                        <TableBody
                          read={() => items}
                          render={renderRow}
                          options={virtual}
                          box={box}
                          handle={rowsInView}
                          onRender={sheet.mark}
                          glide={!!feed && !!state.sort}
                        >
                          {loading && !slots.loading && (
                            <SkeletonRows
                              count={Math.min(state.size, 10)}
                              before={Number(nested) + Number(!!selection)}
                              aligns={
                                columns.length
                                  ? columns.map(({ column }) => column.align)
                                  : [undefined]
                              }
                              after={Number(!!actions)}
                            />
                          )}
                        </TableBody>
                        {totals && (
                          <tfoot>
                            <TotalsRow
                              model={model}
                              partial={model.server && total > list.length}
                              nested={nested}
                              selectable={!!selection}
                              actionPin={endPin}
                              hasActions={!!actions}
                              formatters={formatters}
                            />
                          </tfoot>
                        )}
                      </table>
                      <div className="sg-status" role="status">
                        {renderStatus()}
                      </div>
                    </div>
                    <FetchBar active={model.fetching} />
                    {props.scrollbars !== "native" && <Scrollbars box={box} />}
                  </div>
                  <DraftBar
                    cells={dirtyCells}
                    rows={model.drafts.size}
                    busy={edits.busy}
                    error={edits.error}
                    onSave={() => void edits.save()}
                    onDiscard={edits.discard}
                  />
                  {props.ranges && (
                    <SheetBar sheet={sheet} formatters={formatters} />
                  )}
                  {failure && (
                    <div className="sg-notice" role="alert">
                      {failure.message}
                      <Button onClick={failure.retry}>{t("Try again")}</Button>
                      <Button
                        variant="ghost"
                        onClick={() => setFailure(undefined)}
                      >
                        {t("Dismiss")}
                      </Button>
                    </div>
                  )}
                  {!!model.error && items.length > 0 && (
                    <div className="sg-notice" role="alert">
                      {t("Unable to update. These rows may be out of date.")}
                      <Button icon="refresh" onClick={retry}>
                        {t("Try again")}
                      </Button>
                    </div>
                  )}
                  {slot("footer", null)}
                  {model.pagination &&
                    slot(
                      "pagination",
                      <Pagination
                        page={model.page}
                        pageSize={state.size}
                        sizes={model.pagination.pageSizes}
                        total={total}
                        lines={model.lines}
                        filtered={model.filtered}
                        selected={selection ? state.selected.length : undefined}
                        // Without rows, these states say nothing about the total.
                        status={
                          items.length
                            ? undefined
                            : loading
                              ? "loading"
                              : model.error
                                ? "unknown"
                                : undefined
                        }
                        onPage={grid.goToPage}
                        onSize={(size) => grid.setState({ size, page: 1 })}
                        more={
                          model.infinite
                            ? {
                                disabled: !model.hasMore,
                                busy: model.fetching,
                                load: loadMore,
                              }
                            : undefined
                        }
                      />,
                    )}
                  {selection?.floating && selectionBar}
                  <TooltipLayer root={root} />
                </div>
              </RoomContext.Provider>
            </ParentContext.Provider>
          </NestedContext.Provider>
        </IconContext.Provider>
      </PortalContext.Provider>
    </DirectionProvider>
  );
}

function ChildTable<T extends object, C extends object>({
  name,
  config,
  parent,
  parentId,
}: {
  name: string;
  config: NestedTable<T, C>;
  parent: T;
  parentId: Id;
}) {
  const { data: load, ariaLabel, selection, ...table } = config;
  // Several open rows would stack their floating bars on one spot.
  const chosen = options<TableSelection<C>>(selection);
  return (
    <NestedRows
      name={name}
      parent={parent}
      parentId={parentId}
      load={load}
      cache={config.cache}
      pageSize={
        typeof config.pagination === "object"
          ? config.pagination.pageSize
          : undefined
      }
    >
      {(rows, grid: GridApi<C>) => (
        <SuperTable<C>
          grid={grid}
          {...table}
          // Lighter lines set the rows apart from those of the outer table.
          variant={table.variant ?? "dashed"}
          ariaLabel={
            typeof ariaLabel === "function" ? ariaLabel(parent) : ariaLabel
          }
          selection={chosen && { toolbar: "inline", ...chosen }}
          data={rows}
        />
      )}
    </NestedRows>
  );
}

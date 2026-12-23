import { People } from "../table/Peers.js";
import { useState, type ReactNode } from "react";
import type { GridApi, State } from "@supergrid/core";
import { options, resolveFilters } from "../../config/resolve.js";
import type { createFormatters } from "../../formatters.js";
import { useSavedViews } from "../../hooks/useSavedViews.js";
import type { TableModel } from "../../hooks/useTableModel.js";
import type {
  DensityMode,
  ExportOptions,
  FilterMode,
  SearchOptions,
  SortOptions,
  SuperTableProps,
  ViewOptions,
} from "../../types.js";
import { Actions } from "../primitives/Actions.js";
import { Button, IconButton, Segments } from "../primitives/foundation.js";
import { Dropdown, Popover } from "../primitives/overlays.js";
import { ActiveFilters } from "./ActiveFilters.js";
import { AdvancedFilter } from "./AdvancedFilter.js";
import { CommandFilter } from "./CommandFilter.js";
import { ExportItems, ExportMenu } from "./ExportMenu.js";
import { FacetedFilter } from "./FacetedFilter.js";
import { Search } from "./Search.js";
import { SortMenu } from "./SortMenu.js";
import { ViewMenu } from "./ViewMenu.js";
import { useText, type Text } from "../../labels.js";

const MODES = {
  plain: "Plain",
  advanced: "Advanced",
  command: "Command",
} as const satisfies Record<FilterMode, Text>;

/** Whether the toolbar offers density, so the choice should take effect. */
export function viewOptions<T extends object>(
  toolbar: SuperTableProps<T>["toolbar"],
) {
  if (!toolbar) return undefined;
  return toolbar.view === true
    ? ({
        columns: true,
        density: true,
        pinning: true,
        grouping: true,
      } satisfies ViewOptions)
    : options<ViewOptions>(toolbar.view);
}

export function Toolbar<T extends object, C extends object>({
  props,
  grid,
  state,
  model,
  formatters,
  filterSlot,
  density,
  setDensity,
  fullscreen,
}: {
  props: SuperTableProps<T, C>;
  grid: GridApi<T>;
  state: State<T>;
  model: TableModel<T>;
  formatters: ReturnType<typeof createFormatters>;
  filterSlot: ReactNode;
  density: DensityMode;
  setDensity: (value: DensityMode) => void;
  fullscreen: () => void;
}) {
  const t = useText();
  const toolbar = props.toolbar === false ? undefined : (props.toolbar ?? {});
  const filters = resolveFilters(props.toolbar, model.fields);
  const view = viewOptions(props.toolbar);
  const [chosenMode, setMode] = useState<FilterMode>();
  const saved = useSavedViews(
    typeof view?.savedViews === "object"
      ? view.savedViews.storageKey
      : undefined,
  );
  if (!toolbar) return null;

  const search = options<SearchOptions<T>>(toolbar.search, true);
  const sort =
    props.sortable === false ? undefined : options<SortOptions>(toolbar.sort);
  const exporting = options<ExportOptions<T>>(toolbar.export);
  const mode =
    filters && chosenMode && filters.modes.includes(chosenMode)
      ? chosenMode
      : filters?.mode;
  const controls = {
    grid,
    state,
    formatters,
    facet: model.facet,
    fields: filters?.all ?? [],
  };
  const modes = filters?.modes.map((value) => ({
    value,
    label: t(MODES[value]),
    icon: value,
  }));
  const switcher =
    modes && modes.length > 1 && !filterSlot ? filters?.switcher : undefined;
  const total = model.server ? model.total : model.rows.length;

  const exports = exporting && {
    grid,
    config: exporting,
    filtered: model.filtered,
    selected: state.selected.length,
    loadedOnly: model.server && !exporting.onExport,
  };
  const buttons = (
    <>
      {exports && <ExportMenu {...exports} />}
      <Actions items={toolbar.actions} row={undefined} />
    </>
  );
  // On a phone the main action stays next to the title, and one menu holds
  // the others. CSS shows one of the two, so nothing moves while loading.
  const main = toolbar.actions?.filter(({ variant }) => variant === "primary");
  const others = toolbar.actions?.filter(
    ({ variant }) => variant !== "primary",
  );
  const fewButtons = (
    <>
      <Actions compact items={main} row={undefined} />
      {exports && !others?.length ? (
        <ExportMenu {...exports} />
      ) : (
        <Actions
          menu
          label={t("More actions")}
          before={exports && <ExportItems {...exports} prefix />}
          items={others}
          row={undefined}
        />
      )}
    </>
  );
  const hasButtons = !!exporting || !!toolbar.actions?.length;
  const start = !!search || !!filters;
  const end =
    !!sort ||
    !!view ||
    !!toolbar.refresh ||
    !!toolbar.fullscreen ||
    (hasButtons && !toolbar.title);

  return (
    <>
      {toolbar.title && (
        <header className="sg-heading">
          <div className="sg-heading-text">
            <h2 className="sg-title">
              {toolbar.title}
              {/* Unknown until the first rows arrive. */}
              {(total > 0 || (!model.loading && !model.error)) && (
                <span className="sg-total">{total.toLocaleString()}</span>
              )}
            </h2>
            {toolbar.description && (
              <p className="sg-description">{toolbar.description}</p>
            )}
          </div>
          {(hasButtons || toolbar.leading || props.room) && (
            <div className="sg-heading-actions">
              <People grid={grid} />
              {toolbar.leading && (
                <div className="sg-leading">{toolbar.leading}</div>
              )}
              {hasButtons && (
                <>
                  <div className="sg-buttons">{buttons}</div>
                  <div className="sg-few-buttons">{fewButtons}</div>
                </>
              )}
            </div>
          )}
        </header>
      )}
      {!toolbar.title && toolbar.description && (
        <p className="sg-description">{toolbar.description}</p>
      )}
      {toolbar.leading && !toolbar.title && (
        <div className="sg-topbar">{toolbar.leading}</div>
      )}
      {(start || end) && (
        <div className="sg-tools" role="group" aria-label={t("Table controls")}>
          <div className="sg-tools-start">
            {search && (
              <Search grid={grid} value={state.search} config={search} />
            )}
            {filters &&
              (filterSlot ? (
                <Popover
                  label={t("Filter")}
                  trigger={
                    <Button className="sg-condition" icon="filter">
                      {t("Filter")}
                    </Button>
                  }
                >
                  {filterSlot}
                </Popover>
              ) : (
                <div className="sg-filters">
                  {mode === "plain" &&
                    filters.plain.map((field) => (
                      <FacetedFilter
                        {...controls}
                        key={field.id}
                        field={field}
                      />
                    ))}
                  {mode === "advanced" && <AdvancedFilter {...controls} />}
                  {mode === "command" && <CommandFilter {...controls} />}
                  {switcher === "segments" && (
                    <Segments
                      compact
                      label={t("Filter mode")}
                      value={mode ?? "plain"}
                      options={modes!}
                      onChange={setMode}
                    />
                  )}
                  {switcher === "menu" && (
                    <Dropdown>
                      <Dropdown.Trigger>
                        <IconButton
                          icon={mode ?? "plain"}
                          label={t("Filter mode: {mode}", {
                            mode: t(MODES[mode ?? "plain"]),
                          })}
                        />
                      </Dropdown.Trigger>
                      <Dropdown.Content>
                        <Dropdown.Choices
                          value={mode ?? "plain"}
                          choices={modes!}
                          onChange={setMode}
                        />
                      </Dropdown.Content>
                    </Dropdown>
                  )}
                </div>
              ))}
          </div>
          {end && (
            <div className="sg-tools-end">
              {!toolbar.title && <People grid={grid} />}
              {sort && (
                <SortMenu
                  grid={grid}
                  state={state}
                  fields={model.fields}
                  config={sort}
                />
              )}
              {view && (
                <ViewMenu
                  grid={grid}
                  state={state}
                  fields={model.fields}
                  order={model.order}
                  config={view}
                  saved={saved}
                  density={density}
                  setDensity={setDensity}
                  reorderable={props.reorderable}
                  groupBy={model.groupField?.id}
                />
              )}
              {toolbar.refresh && (
                <IconButton
                  label={t("Refresh")}
                  icon="refresh"
                  data-spin={model.fetching ? "" : undefined}
                  onClick={grid.refresh}
                />
              )}
              {toolbar.fullscreen && (
                <IconButton
                  icon="fullscreen"
                  label={t("Fullscreen")}
                  onClick={fullscreen}
                />
              )}
              {!toolbar.title && buttons}
            </div>
          )}
        </div>
      )}
      {filters && (
        <ActiveFilters
          grid={grid}
          state={state}
          // Filters set from code may use columns outside the toolbar.
          fields={model.fields}
          formatters={formatters}
        />
      )}
    </>
  );
}

import { useEffect, useState, type ReactNode } from "react";
import type { GridApi, State, Row, Id } from "@supergrid/core";
import type { Props, Density } from "../types.js";
import { Input, Button, IconButton, Toolbar } from "../ui/foundation.js";
import { Dropdown, Tooltip } from "../ui/overlays.js";
import { Actions } from "../features/actions.js";
import {
  GridFilter,
  GridColumnManager,
  GridSortMenu,
  GridViewManager,
  GridExportMenu,
} from "../features/controls.js";

export function GridToolbar<T extends object, C extends object>({
  props,
  grid,
  state,
  rows,
  selected,
  fields,
  filter,
  fullscreen,
  setDensity,
  density,
}: {
  props: Props<T, C>;
  grid: GridApi<T>;
  state: State<T>;
  rows: readonly Row<T>[];
  selected: Set<Id>;
  fields: { label: string; id: string }[];
  filter: ReactNode;
  fullscreen: () => void;
  setDensity: (value: Density) => void;
  density: Density;
}) {
  const { toolbar } = props;
  const controls = { grid, state, fields };

  return (
    <>
      {toolbar?.title && <h2 className="sg-title">{toolbar.title}</h2>}
      {toolbar?.description && (
        <p className="sg-description">{toolbar.description}</p>
      )}
      <Toolbar>
        {(toolbar?.search ?? props.searchable) && (
          <GridSearch
            grid={grid}
            value={state.search}
            config={props.searchable}
          />
        )}
        {(toolbar?.filters ?? props.filterable) && (
          <GridFilter
            {...controls}
            advanced={
              typeof props.filterable === "object" &&
              props.filterable.mode === "advanced"
            }
          >
            {filter}
          </GridFilter>
        )}
        {toolbar?.sort && props.sortable && <GridSortMenu {...controls} />}
        <span className="sg-spacer" aria-hidden />
        {toolbar?.columns && (
          <GridColumnManager {...controls} reorderable={props.reorderable} />
        )}
        {toolbar?.views && <GridViewManager {...controls} />}
        {toolbar?.density && (
          <Dropdown>
            <Dropdown.Trigger>
              <Button icon="settings">Density</Button>
            </Dropdown.Trigger>
            <Dropdown.Content>
              {(["compact", "comfortable", "spacious"] as const).map((d) => (
                <Dropdown.Item
                  key={d}
                  icon={density === d ? "check" : undefined}
                  onClick={() => setDensity(d)}
                >
                  <span className="sg-density">{d}</span>
                </Dropdown.Item>
              ))}
            </Dropdown.Content>
          </Dropdown>
        )}
        {toolbar?.refresh && (
          <Tooltip
            trigger={
              <IconButton
                label="Refresh"
                icon="refresh"
                onClick={grid.refresh}
              />
            }
          >
            Refresh
          </Tooltip>
        )}
        {(toolbar?.export ?? props.exportable) && (
          <GridExportMenu download={grid.export} />
        )}
        {toolbar?.fullscreen && (
          <IconButton
            icon="fullscreen"
            label="Fullscreen"
            onClick={fullscreen}
          />
        )}
        <Actions items={toolbar?.actions} row={undefined} />
      </Toolbar>
      {!!selected.size && (
        <div
          className="sg-bulk sg-line"
          role="group"
          aria-label={
            props.ariaLabel
              ? "Selected rows in " + props.ariaLabel
              : "Selected rows"
          }
        >
          <Button variant="ghost" icon="close" onClick={grid.clearSelection}>
            {selected.size} selected
          </Button>
          <Actions
            items={props.bulkActions}
            row={rows.filter((r) => selected.has(r.id)).map((r) => r.data)}
          />
        </div>
      )}
    </>
  );
}

function GridSearch<T extends object>({
  grid,
  value,
  config,
}: {
  grid: GridApi<T>;
  value: string;
  config: Props<T>["searchable"];
}) {
  const [term, setTerm] = useState(value);
  const search = typeof config === "object" ? config : {};

  useEffect(() => setTerm(value), [value]);

  useEffect(() => {
    if (term === value) return;
    const timer = setTimeout(() => grid.search(term), search.debounce ?? 150);
    return () => clearTimeout(timer);
  }, [term, search.debounce, grid, value]);

  return (
    <Input
      type="search"
      aria-label="Search"
      icon="search"
      placeholder={search.placeholder ?? "Search…"}
      value={term}
      onChange={(e) => setTerm(e.target.value)}
    />
  );
}

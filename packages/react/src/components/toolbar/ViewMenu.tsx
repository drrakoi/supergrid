import { useDirection } from "@base-ui/react/direction-provider";
import { useState } from "react";
import { captureView, type GridApi, type State } from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import type { useSavedViews } from "../../hooks/useSavedViews.js";
import type { DensityMode, ViewOptions } from "../../types.js";
import {
  Button,
  Checkbox,
  IconButton,
  Input,
  Label,
} from "../primitives/foundation.js";
import { Popover } from "../primitives/overlays.js";
import { Select } from "../primitives/select.js";
import { SortableList } from "../primitives/SortableList.js";
import { useText } from "../../labels.js";

const DENSITIES = {
  auto: "Auto",
  compact: "Compact",
  default: "Default",
  comfortable: "Comfortable",
  spacious: "Spacious",
} as const;

interface ViewProps<T extends object> {
  grid: GridApi<T>;
  state: State<T>;
  fields: readonly GridField<T>[];
  /** Every column id in display order, hidden ones included. */
  order: readonly string[];
}

export function ViewMenu<T extends object>({
  config,
  saved,
  density,
  setDensity,
  reorderable,
  groupBy,
  ...view
}: ViewProps<T> & {
  config: ViewOptions;
  saved: ReturnType<typeof useSavedViews>;
  density: DensityMode;
  setDensity: (density: DensityMode) => void;
  reorderable?: boolean;
  groupBy?: string;
}) {
  const t = useText();
  const groups = config.grouping
    ? view.fields.filter((field) => field.groupable)
    : [];
  return (
    <Popover
      label={t("View")}
      align="end"
      className="sg-view"
      trigger={
        <Button className="sg-tool" icon="settings">
          <span className="sg-tool-label">{t("View")}</span>
        </Button>
      }
    >
      {config.density && (
        <section>
          <h3>{t("Density")}</h3>
          <Select
            label={t("Density")}
            value={density}
            options={(Object.keys(DENSITIES) as DensityMode[]).map((value) => ({
              value,
              label: t(DENSITIES[value]),
            }))}
            onChange={(value) => setDensity(value as DensityMode)}
          />
        </section>
      )}
      {groups.length > 0 && (
        <section>
          <h3>{t("Group by")}</h3>
          <Select
            label={t("Group by")}
            value={groupBy ?? ""}
            options={[
              { value: "", label: t("None") },
              ...groups.map(({ id, label }) => ({ value: id, label })),
            ]}
            onChange={(id) => view.grid.groupBy(id || null)}
          />
        </section>
      )}
      {(config.columns || config.pinning) && (
        <Columns
          {...view}
          toggles={!!config.columns}
          pinning={!!config.pinning}
          reorderable={reorderable}
        />
      )}
      {config.savedViews && (
        <SavedViews grid={view.grid} state={view.state} saved={saved} />
      )}
    </Popover>
  );
}

function Columns<T extends object>({
  grid,
  state,
  fields,
  order,
  toggles,
  pinning,
  reorderable,
}: ViewProps<T> & {
  toggles: boolean;
  pinning: boolean;
  reorderable?: boolean;
}) {
  const t = useText();
  const rtl = useDirection() === "rtl";
  const [term, setTerm] = useState("");
  const index = new Map(fields.map((field) => [field.id, field]));
  const needle = term.trim().toLowerCase();
  const shown = order.filter((id) => {
    const field = index.get(id);
    if (!field?.label.toLowerCase().includes(needle)) return false;
    // Leave out columns with nothing to change, such as the days of a week.
    const { hideable, pinnable } = field.column;
    return (
      reorderable ||
      (toggles && hideable !== false) ||
      (pinning && pinnable !== false)
    );
  });

  return (
    <section>
      <h3>{t("Columns")}</h3>
      {fields.length > 5 && (
        <Input
          icon="search"
          aria-label={t("Search columns")}
          placeholder={t("Search columns…")}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
        />
      )}
      <SortableList
        items={shown}
        labels={new Map(fields.map((field) => [field.id, field.label]))}
        onReorder={(next) => grid.setState({ order: next })}
      >
        {(id, handle) => {
          const field = index.get(id)!;
          const pin = (state.pins[id] ?? field.column.pinned) || undefined;
          const fixed = field.column.hideable === false;
          return (
            <>
              {/* A filtered list has no meaningful drop position. */}
              {reorderable && !needle && handle}
              {toggles ? (
                <Label>
                  <Checkbox
                    aria-label={field.label}
                    disabled={fixed}
                    checked={fixed || !state.hidden.includes(id)}
                    onCheckedChange={(checked) =>
                      checked ? grid.showColumn(id) : grid.hideColumn(id)
                    }
                  />
                  {field.label}
                </Label>
              ) : (
                <span className="sg-label">{field.label}</span>
              )}
              {pinning &&
                field.column.pinnable !== false &&
                (["left", "right"] as const).map((side) => (
                  <IconButton
                    key={side}
                    className="sg-pin"
                    icon={(side === "left") !== rtl ? "pinLeft" : "pinRight"}
                    label={t(
                      (side === "left") !== rtl
                        ? "Pin {column} left"
                        : "Pin {column} right",
                      { column: field.label },
                    )}
                    aria-pressed={pin === side}
                    onClick={() =>
                      grid.pinColumn(id, pin === side ? false : side)
                    }
                  />
                ))}
            </>
          );
        }}
      </SortableList>
      {!shown.length && <p className="sg-hint">{t("No matching columns")}</p>}
    </section>
  );
}

function SavedViews<T extends object>({
  grid,
  state,
  saved,
}: Pick<ViewProps<T>, "grid" | "state"> & {
  saved: ReturnType<typeof useSavedViews>;
}) {
  const t = useText();
  return (
    <section>
      <h3>{t("Saved views")}</h3>
      {saved.views.map(({ name, view }) => (
        <div className="sg-line" key={name}>
          <Button variant="ghost" onClick={() => grid.applyView(view)}>
            {name}
          </Button>
          <IconButton
            icon="delete"
            label={t("Delete {name}", { name })}
            onClick={() => saved.remove(name)}
          />
        </div>
      ))}
      <form
        className="sg-line"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const name = String(new FormData(form).get("name")).trim();
          if (!name) return;
          saved.save({ name, view: captureView(state) });
          form.reset();
        }}
      >
        <Input
          name="name"
          required
          aria-label={t("View name")}
          placeholder={t("Name this view")}
        />
        <Button type="submit">{t("Save")}</Button>
      </form>
    </section>
  );
}

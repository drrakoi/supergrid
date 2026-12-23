import { useState, type ReactNode } from "react";
import type { GridApi, State, Operator, SortRule } from "@supergrid/core";
import {
  Button,
  Checkbox,
  IconButton,
  Input,
  Label,
} from "../ui/foundation.js";
import { Popover, Dropdown } from "../ui/overlays.js";
import { Select } from "../ui/select.js";

type Controls<T extends object> = {
  grid: GridApi<T>;
  state: State<T>;
  fields: readonly { id: string; label: string }[];
};

const operators: { value: Operator; label: string }[] = [
  { value: "equals", label: "Equals" },
  { value: "contains", label: "Contains" },
  { value: "gt", label: "Greater than" },
  { value: "lt", label: "Less than" },
  { value: "not", label: "Does not equal" },
];

export function GridFilter<T extends object>({
  grid,
  state,
  fields,
  children,
  advanced,
}: Controls<T> & { children?: ReactNode; advanced: boolean }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [operator, setOperator] = useState<Operator>("equals");
  const field = fields.find((f) => f.id === key) ?? fields[0];

  return (
    <Popover
      label="Filter"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button className="sg-condition" icon="filter">
          Filter {state.filters.length || ""}
        </Button>
      }
    >
      {children ?? (
        <>
          {state.filters.map((filter, i) => (
            <div className="sg-line" key={i}>
              {fields.find((f) => f.id === filter.key)?.label} {filter.operator}{" "}
              {String(filter.value)}
              <IconButton
                label="Remove condition"
                icon="close"
                onClick={() =>
                  grid.setState({
                    filters: state.filters.filter((_, j) => i !== j),
                    page: 1,
                  })
                }
              />
            </div>
          ))}
          <form
            className="sg-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("value");
              if (!field) return;
              if (advanced)
                grid.setState({
                  filters: [
                    ...state.filters,
                    { key: field.id, operator, value },
                  ],
                  page: 1,
                });
              else {
                grid.filter(field.id, operator, value);
                setOpen(false);
              }
            }}
          >
            <Select
              label="Field"
              value={field?.id ?? ""}
              options={fields.map((f) => ({ label: f.label, value: f.id }))}
              onChange={setKey}
            />
            <Select
              label="Operator"
              value={operator}
              options={operators}
              onChange={(value) => setOperator(value as Operator)}
            />
            <Input name="value" aria-label="Value" placeholder="Value" />
            <div className="sg-line">
              <Button type="submit" disabled={!field} variant="primary">
                {advanced ? "Add condition" : "Apply"}
              </Button>
              <Button
                onClick={() => {
                  grid.clearFilters();
                  setOpen(false);
                }}
              >
                Clear
              </Button>
            </div>
          </form>
        </>
      )}
    </Popover>
  );
}

export function GridColumnManager<T extends object>({
  grid,
  state,
  fields,
  reorderable,
}: Controls<T> & { reorderable?: boolean }) {
  const order = [
    ...new Set([...state.order, ...fields.map((f) => f.id)]),
  ].filter((id) => fields.some((f) => f.id === id));

  function move(index: number, by: number) {
    const next = order.slice();
    next.splice(index + by, 0, ...next.splice(index, 1));
    grid.setState({ order: next });
  }

  return (
    <Popover label="Columns" trigger={<Button icon="columns">Columns</Button>}>
      {order.map((id, i) => {
        const label = fields.find((f) => f.id === id)!.label;
        return (
          <div className="sg-line" key={id}>
            <Label>
              <Checkbox
                aria-label={label}
                checked={!state.hidden.includes(id)}
                onCheckedChange={(checked) =>
                  checked ? grid.showColumn(id) : grid.hideColumn(id)
                }
              />
              {label}
            </Label>
            {reorderable && (
              <>
                <IconButton
                  icon="sortAsc"
                  label={"Move " + label + " up"}
                  disabled={!i}
                  onClick={() => move(i, -1)}
                />
                <IconButton
                  icon="sortDesc"
                  label={"Move " + label + " down"}
                  disabled={i === order.length - 1}
                  onClick={() => move(i, 1)}
                />
              </>
            )}
          </div>
        );
      })}
    </Popover>
  );
}

export function GridSortMenu<T extends object>({
  grid,
  state,
  fields,
}: Controls<T>) {
  const rules: SortRule[] = state.sort
    ? [
        { key: state.sort.key, direction: state.sort.direction },
        ...(state.sort.secondary ?? []),
      ]
    : [];

  function update([first, ...secondary]: SortRule[]) {
    grid.setState({ page: 1, sort: first ? { ...first, secondary } : null });
  }

  return (
    <Popover
      label="Sort"
      trigger={
        <Button className="sg-condition" icon="sort">
          Sort {rules.length || ""}
        </Button>
      }
    >
      {fields.map(({ id, label }) => {
        const index = rules.findIndex((r) => r.key === id);
        return (
          <div className="sg-line" key={id}>
            <Button
              variant="ghost"
              icon={
                index < 0
                  ? "sort"
                  : rules[index].direction === "asc"
                    ? "sortAsc"
                    : "sortDesc"
              }
              onClick={() =>
                update(
                  index < 0
                    ? [...rules, { key: id, direction: "asc" }]
                    : rules.map((r) =>
                        r.key === id
                          ? {
                              key: id,
                              direction: r.direction === "asc" ? "desc" : "asc",
                            }
                          : r,
                      ),
                )
              }
            >
              {index >= 0 && index + 1} {label}
            </Button>
            {index >= 0 && (
              <IconButton
                icon="close"
                label={"Remove " + label}
                onClick={() => update(rules.filter((r) => r.key !== id))}
              />
            )}
          </div>
        );
      })}
    </Popover>
  );
}

export function GridViewManager<T extends object>({
  grid,
  state,
}: Controls<T>) {
  type View = Pick<
    State<T>,
    | "sort"
    | "order"
    | "hidden"
    | "widths"
    | "filters"
    | "search"
    | "size"
    | "pins"
  >;
  const [views, setViews] = useState(new Map<string, View>());

  return (
    <Popover label="Views" trigger={<Button icon="save">Views</Button>}>
      <form
        className="sg-line"
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name")).trim();
          if (!name) return;
          const { sort, order, hidden, widths, filters, search, size, pins } =
            state;
          setViews(
            new Map(views).set(name, {
              sort,
              order,
              hidden,
              widths,
              filters,
              search,
              size,
              pins,
            }),
          );
          e.currentTarget.reset();
        }}
      >
        <Input
          name="name"
          required
          aria-label="View name"
          placeholder="View name"
        />
        <Button type="submit">Save</Button>
      </form>
      {Array.from(views, ([name, view]) => (
        <div className="sg-line" key={name}>
          <Button onClick={() => grid.setState({ ...view, page: 1 })}>
            {name}
          </Button>
          <IconButton
            icon="delete"
            label={"Delete " + name}
            onClick={() => {
              const next = new Map(views);
              next.delete(name);
              setViews(next);
            }}
          />
        </div>
      ))}
    </Popover>
  );
}

export function GridExportMenu({
  download,
}: {
  download: (format: "csv" | "json") => void;
}) {
  return (
    <Dropdown>
      <Dropdown.Trigger>
        <Button className="sg-export" icon="export">
          Export
        </Button>
      </Dropdown.Trigger>
      <Dropdown.Content>
        {(["csv", "json"] as const).map((format) => (
          <Dropdown.Item
            key={format}
            icon="export"
            onClick={() => download(format)}
          >
            Export {format.toUpperCase()}
          </Dropdown.Item>
        ))}
      </Dropdown.Content>
    </Dropdown>
  );
}

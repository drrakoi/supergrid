import {
  sortRules,
  type GridApi,
  type SortRule,
  type State,
} from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import type { SortOptions } from "../../types.js";
import { Button, IconButton } from "../primitives/foundation.js";
import { Popover } from "../primitives/overlays.js";
import { Select } from "../primitives/select.js";
import { SortableList } from "../primitives/SortableList.js";
import { useText } from "../../labels.js";

export function SortMenu<T extends object>({
  grid,
  state,
  fields,
  config,
}: {
  grid: GridApi<T>;
  state: State<T>;
  fields: readonly GridField<T>[];
  config: SortOptions;
}) {
  const t = useText();
  const directions = [
    { value: "asc", label: t("Ascending") },
    { value: "desc", label: t("Descending") },
  ];
  const rules = sortRules(state.sort);
  const sortable = fields.filter((field) => field.column.sortable !== false);
  const unused = sortable.filter(
    (field) => !rules.some((rule) => rule.key === field.id),
  );
  const labels = new Map(fields.map((field) => [field.id, field.label]));
  const multiple = config.multiple !== false;
  const reorderable =
    multiple && config.reorderable !== false && rules.length > 1;

  const change = (key: string, next: SortRule) =>
    grid.setSort(rules.map((rule) => (rule.key === key ? next : rule)));

  return (
    <Popover
      label={t("Sort")}
      align="end"
      className="sg-builder"
      trigger={
        <Button
          className="sg-tool"
          icon="sort"
          data-active={!!rules.length || undefined}
        >
          <span className="sg-tool-label">{t("Sort")}</span>
          {!!rules.length && (
            <span className="sg-condition-value">{rules.length}</span>
          )}
        </Button>
      }
    >
      {!rules.length && <p className="sg-hint">{t("No sorting applied.")}</p>}
      <SortableList
        items={rules.map((rule) => rule.key)}
        labels={labels}
        onReorder={(keys) =>
          grid.setSort(keys.map((key) => rules.find((r) => r.key === key)!))
        }
      >
        {(key, handle) => {
          const rule = rules.find((item) => item.key === key)!;
          const label = labels.get(key) ?? key;
          return (
            <>
              {reorderable && handle}
              <Select
                label={t("Sort by")}
                value={key}
                options={[
                  { value: key, label },
                  ...unused.map((field) => ({
                    value: field.id,
                    label: field.label,
                  })),
                ]}
                onChange={(next) => change(key, { ...rule, key: next })}
              />
              <Select
                label={t("{column} direction", { column: label })}
                value={rule.direction}
                options={directions}
                onChange={(direction) =>
                  change(key, {
                    key,
                    direction: direction as SortRule["direction"],
                  })
                }
              />
              <IconButton
                icon="close"
                label={t("Remove {column}", { column: label })}
                onClick={() =>
                  grid.setSort(rules.filter((item) => item.key !== key))
                }
              />
            </>
          );
        }}
      </SortableList>
      <div className="sg-line">
        <Button
          icon="add"
          disabled={!unused.length || (!multiple && rules.length > 0)}
          onClick={() =>
            grid.setSort([...rules, { key: unused[0].id, direction: "asc" }])
          }
        >
          {t("Add sort")}
        </Button>
        {!!rules.length && (
          <Button variant="ghost" onClick={() => grid.setSort([])}>
            {t("Clear all")}
          </Button>
        )}
      </div>
    </Popover>
  );
}

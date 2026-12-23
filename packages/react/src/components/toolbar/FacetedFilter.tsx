import { calendarDay, isIncomplete, type FilterRule } from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import { Icon } from "../../icons/index.js";
import { DebouncedInput } from "../primitives/DebouncedInput.js";
import { Button } from "../primitives/foundation.js";
import { Popover } from "../primitives/overlays.js";
import {
  describeValue,
  listValue,
  plainRuleIndex,
  putRule,
} from "./filters.js";
import { OptionList } from "./OptionList.js";
import { RangeInputs } from "./RangeInputs.js";
import type { FilterControls } from "./shared.js";
import { useText } from "../../labels.js";

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return calendarDay(date);
}

const PRESETS = [
  { label: "Last 7 days", days: 6 },
  { label: "Last 30 days", days: 29 },
  { label: "Last 90 days", days: 89 },
] as const;

/** One button per column. The control follows the column's filter type. */
export function FacetedFilter<T extends object>({
  field,
  grid,
  state,
  facet,
  formatters,
}: Omit<FilterControls<T>, "fields"> & { field: GridField<T> }) {
  const t = useText();
  const index = plainRuleIndex(state.filters, field);
  const rule = index < 0 ? undefined : state.filters[index];
  const active = !!rule && !isIncomplete(rule);
  const type = field.filter?.type ?? "text";

  function apply(operator: FilterRule["operator"], value: unknown) {
    const next = { key: field.id, operator, value };
    grid.setFilters(
      putRule(state.filters, index, isIncomplete(next) ? undefined : next),
    );
  }

  function control() {
    switch (type) {
      case "range":
      case "date-range":
        return (
          <>
            <RangeInputs
              label={field.label}
              kind={type === "range" ? "number" : "date"}
              value={rule?.value}
              onChange={(value) => apply("between", value)}
            />
            {type === "date-range" && (
              <div className="sg-presets">
                {PRESETS.map(({ label, days }) => (
                  <Button
                    key={label}
                    onClick={() =>
                      apply("between", [daysAgo(days), daysAgo(0)])
                    }
                  >
                    {t(label)}
                  </Button>
                ))}
              </div>
            )}
          </>
        );
      case "text":
        return (
          <DebouncedInput
            aria-label={t("{column} contains", { column: field.label })}
            placeholder={t("Contains…")}
            value={String(rule?.value ?? "")}
            onCommit={(value) => apply("contains", value)}
          />
        );
      default:
        return (
          <OptionList
            label={field.label}
            options={facet(field)}
            selected={listValue(rule?.value)}
            single={type === "select"}
            onChange={(values) => apply("in", values)}
          />
        );
    }
  }

  return (
    <Popover
      label={t("{column} filter", { column: field.label })}
      trigger={
        <Button className="sg-condition" data-active={active || undefined}>
          {field.label}
          {active && (
            <span className="sg-condition-value">
              {describeValue(field, rule, formatters, t)}
            </span>
          )}
          <Icon name="collapse" />
        </Button>
      }
    >
      <FilterBody>{control}</FilterBody>
      {active && (
        <Button
          variant="ghost"
          className="sg-full"
          onClick={() =>
            grid.setFilters(putRule(state.filters, index, undefined))
          }
        >
          {t("Clear filter")}
        </Button>
      )}
    </Popover>
  );
}

/** Popover content mounts when opened, so counting waits until it is needed. */
function FilterBody({ children }: { children: () => React.ReactNode }) {
  return children();
}

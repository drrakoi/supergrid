import type { FilterRule, Operator } from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import { DebouncedInput } from "../primitives/DebouncedInput.js";
import { Button, IconButton } from "../primitives/foundation.js";
import { Popover } from "../primitives/overlays.js";
import { Select } from "../primitives/select.js";
import {
  describeValue,
  listValue,
  newRule,
  operatorLabel,
  OPERATORS,
  putRule,
  withOperator,
} from "./filters.js";
import { OptionList } from "./OptionList.js";
import { RangeInputs } from "./RangeInputs.js";
import type { FilterControls } from "./shared.js";
import { useText } from "../../labels.js";

/** A condition builder. Conditions combine with either "and" or "or". */
export function AdvancedFilter<T extends object>(controls: FilterControls<T>) {
  const t = useText();
  const { grid, state, fields } = controls;
  const { filters } = state;
  const join = state.join ?? "and";
  const count = filters.length;

  return (
    <Popover
      label={t("Filters")}
      className="sg-builder"
      trigger={
        <Button
          className="sg-condition"
          icon="filter"
          data-active={!!count || undefined}
        >
          {t("Filter")}
          {!!count && <span className="sg-condition-value">{count}</span>}
        </Button>
      }
    >
      {!count && <p className="sg-hint">{t("No filters applied.")}</p>}
      {filters.map((rule, index) => {
        const field = fields.find((item) => item.id === rule.key);
        // Columns outside this toolbar stay visible in the active filter row.
        if (!field) return null;
        const put = (next: FilterRule | undefined) =>
          grid.setFilters(putRule(filters, index, next));
        const operators = OPERATORS[field.filter?.type ?? "text"];
        const number = index + 1;
        return (
          <div
            key={index}
            className="sg-rule"
            role="group"
            aria-label={t("Filter condition {number}", { number })}
          >
            {index === 0 ? (
              <span className="sg-rule-join">{t("Where")}</span>
            ) : index === 1 ? (
              <Select
                label={t("Combine conditions")}
                value={join}
                options={[
                  { value: "and", label: t("And") },
                  { value: "or", label: t("Or") },
                ]}
                onChange={(value) =>
                  grid.setFilters(filters, value as "and" | "or")
                }
              />
            ) : (
              <span className="sg-rule-join">
                {t(join === "and" ? "And" : "Or")}
              </span>
            )}
            <Select
              label={t("Field")}
              value={rule.key}
              options={fields.map((f) => ({ label: f.label, value: f.id }))}
              onChange={(id) => put(newRule(fields.find((f) => f.id === id)!))}
            />
            <Select
              label={t("Operator")}
              value={rule.operator}
              options={[...new Set([...operators, rule.operator])].map(
                (value) => ({
                  value,
                  label: t(operatorLabel(value, field.kind)),
                }),
              )}
              onChange={(value) => put(withOperator(rule, value as Operator))}
            />
            <RuleValue {...controls} field={field} rule={rule} onChange={put} />
            <IconButton
              label={t("Remove condition {number}", { number })}
              icon="close"
              onClick={() => put(undefined)}
            />
          </div>
        );
      })}
      <div className="sg-line">
        <Button
          icon="add"
          onClick={() => grid.setFilters([...filters, newRule(fields[0])])}
        >
          {t("Add filter")}
        </Button>
        {!!count && (
          <Button variant="ghost" onClick={() => grid.setFilters([], "and")}>
            {t("Clear all")}
          </Button>
        )}
      </div>
    </Popover>
  );
}

function RuleValue<T extends object>({
  field,
  rule,
  facet,
  formatters,
  onChange,
}: FilterControls<T> & {
  field: GridField<T>;
  rule: FilterRule;
  onChange: (rule: FilterRule) => void;
}) {
  const { operator, value } = rule;
  const t = useText();
  const set = (next: unknown) => onChange({ ...rule, value: next });

  if (operator === "empty" || operator === "notEmpty")
    return <span className="sg-rule-value" />;
  if (operator === "between")
    return (
      <div className="sg-rule-value">
        <RangeInputs
          label={field.label}
          kind={field.kind ?? "number"}
          value={value}
          onChange={set}
        />
      </div>
    );
  if (operator === "in" || operator === "notIn")
    return (
      <div className="sg-rule-value">
        <Popover
          label={t("{column} values", { column: field.label })}
          trigger={
            <Button className="sg-full sg-select">
              {describeValue(field, rule, formatters, t) || t("Select values")}
            </Button>
          }
        >
          <RuleOptions
            load={() => facet(field)}
            label={field.label}
            selected={listValue(value)}
            onChange={set}
          />
        </Popover>
      </div>
    );
  return (
    <div className="sg-rule-value">
      <DebouncedInput
        type={
          field.kind === "date"
            ? "date"
            : field.kind === "number"
              ? "number"
              : "text"
        }
        step="any"
        aria-label={t("Value")}
        placeholder={t("Value")}
        value={String(value ?? "")}
        onCommit={set}
      />
    </div>
  );
}

function RuleOptions({
  load,
  ...props
}: Omit<Parameters<typeof OptionList>[0], "options"> & {
  load: () => Parameters<typeof OptionList>[0]["options"];
}) {
  return <OptionList {...props} options={load()} />;
}

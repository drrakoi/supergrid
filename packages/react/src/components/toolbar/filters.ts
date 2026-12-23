import type { FilterRule, Operator } from "@supergrid/core";
import type { createFormatters } from "../../formatters.js";
import type { Text, Translate } from "../../labels.js";
import type { GridField } from "../../config/fields.js";
import type { ColumnOption, FilterType } from "../../types.js";

type AnyField = Pick<
  GridField<never>,
  "id" | "label" | "type" | "filter" | "options" | "kind"
> & { column: { currency?: string; format?: unknown } };

const EMPTY: Operator[] = ["empty", "notEmpty"];
const NUMBER: Operator[] = [
  "equals",
  "not",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
  ...EMPTY,
];

export const OPERATORS: Record<FilterType, Operator[]> = {
  text: ["contains", "notContains", "equals", "not", ...EMPTY],
  range: NUMBER,
  "date-range": NUMBER,
  "multi-select": ["in", "notIn", ...EMPTY],
  select: ["in", "notIn", ...EMPTY],
  boolean: ["in", ...EMPTY],
};

const LABELS: Record<Operator, Text> = {
  equals: "is",
  not: "is not",
  contains: "contains",
  notContains: "does not contain",
  gt: "is greater than",
  gte: "is at least",
  lt: "is less than",
  lte: "is at most",
  between: "is between",
  in: "is any of",
  notIn: "is none of",
  empty: "is empty",
  notEmpty: "is not empty",
};
const DATE_LABELS: Partial<Record<Operator, Text>> = {
  gt: "is after",
  gte: "is on or after",
  lt: "is before",
  lte: "is on or before",
};

export function operatorLabel(operator: Operator, kind?: "number" | "date") {
  return (
    (kind === "date" ? DATE_LABELS[operator] : undefined) ?? LABELS[operator]
  );
}

export function emptyValue(operator: Operator): unknown {
  if (operator === "between") return [null, null];
  if (operator === "in" || operator === "notIn") return [];
  return operator === "empty" || operator === "notEmpty" ? null : "";
}

export function newRule(field: AnyField): FilterRule {
  const type = field.filter?.type ?? "text";
  // Start with what plain mode edits, so both modes show the same control.
  const operator = field.kind ? "between" : OPERATORS[type][0];
  return { key: field.id, operator, value: emptyValue(operator) };
}

const shape = (operator: Operator) =>
  JSON.stringify(emptyValue(operator)) ?? "";

/** Change the operator and keep the value when it still fits. */
export function withOperator(rule: FilterRule, operator: Operator): FilterRule {
  const value =
    shape(rule.operator) === shape(operator)
      ? rule.value
      : emptyValue(operator);
  return { ...rule, operator, value };
}

export const listValue = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value == null || value === "" ? [] : [value];

export const rangeValue = (value: unknown): [unknown, unknown] =>
  Array.isArray(value) ? [value[0] ?? null, value[1] ?? null] : [null, null];

/**
 * The rule a plain-mode control edits. Anything it cannot represent stays in
 * place and shows up in the active filter row.
 */
export function plainRuleIndex(
  filters: readonly FilterRule[],
  field: AnyField,
) {
  const type = field.filter?.type ?? "text";
  const editable: Operator[] =
    type === "text"
      ? ["contains"]
      : type === "range" || type === "date-range"
        ? ["between"]
        : ["in"];
  return filters.findIndex(
    (rule) => rule.key === field.id && editable.includes(rule.operator),
  );
}

/** Replace, append or remove one rule. */
export function putRule(
  filters: readonly FilterRule[],
  index: number,
  rule: FilterRule | undefined,
) {
  if (index < 0) return rule ? [...filters, rule] : filters;
  return filters.flatMap((item, i) =>
    i === index ? (rule ? [rule] : []) : [item],
  );
}

export function describeValue(
  field: AnyField,
  { operator, value }: FilterRule,
  formatters: ReturnType<typeof createFormatters>,
  t: Translate,
): string {
  const one = (item: unknown) => {
    const option = field.options?.find(
      (candidate: ColumnOption) => String(candidate.value) === String(item),
    );
    if (option) return option.label;
    if (field.kind === "date") return formatters.date(item, "date");
    if (field.type === "currency")
      return formatters.number(item, "currency", field.column.currency);
    if (field.kind === "number") return formatters.number(item, "number");
    return String(item);
  };
  if (operator === "empty" || operator === "notEmpty") return "";
  if (operator === "between") {
    const [from, to] = rangeValue(value);
    if (from == null || from === "")
      return t("up to {value}", { value: one(to) });
    if (to == null || to === "") return t("from {value}", { value: one(from) });
    return one(from) + " – " + one(to);
  }
  const items = listValue(value).map(one);
  return items.length > 2
    ? `${items.slice(0, 2).join(", ")} +${items.length - 2}`
    : items.join(", ");
}

/** The filter as words, for example "Status is any of Active, Pending". */
export function describeRule(
  field: AnyField,
  rule: FilterRule,
  formatters: ReturnType<typeof createFormatters>,
  t: Translate,
) {
  const value = describeValue(field, rule, formatters, t);
  const operator =
    rule.operator === "between" || (rule.operator === "in" && value)
      ? "is"
      : operatorLabel(rule.operator, field.kind);
  return [field.label, t(operator), value].filter(Boolean).join(" ");
}

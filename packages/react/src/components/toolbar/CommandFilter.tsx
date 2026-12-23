import { useId, useRef, useState } from "react";
import {
  calendarDay,
  isIncomplete,
  type FilterRule,
  type Operator,
} from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import { Icon } from "../../icons/index.js";
import { Button } from "../primitives/foundation.js";
import { Popover } from "../primitives/overlays.js";
import {
  listValue,
  operatorLabel,
  plainRuleIndex,
  putRule,
} from "./filters.js";
import type { FilterControls } from "./shared.js";
import { useText } from "../../labels.js";

type Item = {
  id: string;
  label: string;
  hint?: string;
  checked?: boolean;
  run: () => void;
};

const NUMBERS: Operator[] = ["equals", "gte", "lte", "not"];
const TEXT: Operator[] = ["contains", "equals", "notContains"];

/** Type a column, then a value. Every step works from the keyboard. */
export function CommandFilter<T extends object>(controls: FilterControls<T>) {
  const t = useText();
  const [open, setOpen] = useState(false);
  const count = controls.state.filters.filter((f) => !isIncomplete(f)).length;

  return (
    <Popover
      label={t("Filter commands")}
      className="sg-command"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          className="sg-condition"
          icon="command"
          data-active={!!count || undefined}
        >
          {t("Filter")}
          {!!count && <span className="sg-condition-value">{count}</span>}
        </Button>
      }
    >
      <Palette {...controls} close={() => setOpen(false)} />
    </Popover>
  );
}

function Palette<T extends object>({
  grid,
  state,
  fields,
  facet,
  close,
}: FilterControls<T> & { close: () => void }) {
  const t = useText();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [field, setField] = useState<GridField<T>>();
  const [term, setTerm] = useState("");
  const [cursor, setCursor] = useState(0);
  const text = term.trim();

  function enter(next: GridField<T> | undefined) {
    setField(next);
    setTerm("");
    setCursor(0);
    input.current?.focus();
  }

  function add(rule: FilterRule) {
    grid.setFilters([...state.filters, rule]);
    close();
  }

  function valueItems(target: GridField<T>): Item[] {
    const type = target.filter?.type ?? "text";
    if (type === "range" || type === "date-range") {
      const kind = target.kind ?? "number";
      const parsed =
        kind === "number"
          ? text && Number.isFinite(Number(text))
            ? Number(text)
            : undefined
          : /^\d{4}-\d{2}-\d{2}$/.test(text)
            ? calendarDay(text)
            : undefined;
      if (parsed === undefined) return [];
      return NUMBERS.map((operator) => ({
        id: operator,
        label: `${target.label} ${t(operatorLabel(operator, kind))} ${text}`,
        run: () => add({ key: target.id, operator, value: parsed }),
      }));
    }
    if (type === "text")
      return text
        ? TEXT.map((operator) => ({
            id: operator,
            label: `${target.label} ${t(operatorLabel(operator))} “${text}”`,
            run: () => add({ key: target.id, operator, value: text }),
          }))
        : [];

    const index = plainRuleIndex(state.filters, target);
    const selected = listValue(state.filters[index]?.value);
    return facet(target)
      .filter((option) =>
        option.label.toLowerCase().includes(text.toLowerCase()),
      )
      .map((option) => {
        const checked = selected.some(
          (value) => String(value) === String(option.value),
        );
        return {
          id: String(option.value),
          label: option.label,
          hint: option.count?.toLocaleString(),
          checked,
          run: () => {
            const value = checked
              ? selected.filter((v) => String(v) !== String(option.value))
              : type === "select"
                ? [option.value]
                : [...selected, option.value];
            grid.setFilters(
              putRule(
                state.filters,
                index,
                value.length
                  ? { key: target.id, operator: "in", value }
                  : undefined,
              ),
            );
          },
        };
      });
  }

  const items: Item[] = field
    ? valueItems(field)
    : fields
        .filter((item) => item.label.toLowerCase().includes(text.toLowerCase()))
        .map((item) => ({
          id: item.id,
          label: item.label,
          run: () => enter(item),
        }));
  const active = Math.min(cursor, items.length - 1);
  const hint =
    field?.kind === "date"
      ? t("Type a date as YYYY-MM-DD")
      : field?.kind === "number"
        ? t("Type a number")
        : field && !field.options && field.filter?.type === "text"
          ? t("Type some text")
          : t("No matches");

  return (
    <>
      <div className="sg-command-input">
        {field ? (
          <Button
            variant="ghost"
            aria-label={t("Back to columns from {column}", {
              column: field.label,
            })}
            onClick={() => enter(undefined)}
          >
            {field.label}:
          </Button>
        ) : (
          <Icon name="search" />
        )}
        <input
          ref={input}
          autoFocus
          role="combobox"
          aria-label={
            field
              ? t("Filter {column}", { column: field.label })
              : t("Filter by column")
          }
          aria-expanded
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={items[active] ? `${id}-${active}` : undefined}
          placeholder={t(field ? "Value…" : "Filter by column…")}
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            setCursor(0);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              if (items.length)
                setCursor((active + step + items.length) % items.length);
            } else if (event.key === "Enter") {
              event.preventDefault();
              items[active]?.run();
            } else if (event.key === "Backspace" && !term && field) {
              event.preventDefault();
              enter(undefined);
            }
          }}
        />
      </div>
      <div
        id={id}
        role="listbox"
        aria-label={field ? field.label : t("Columns")}
        aria-multiselectable={field?.filter?.type === "multi-select"}
        className="sg-options"
      >
        {items.map((item, index) => (
          <div
            key={item.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={item.checked ?? index === active}
            data-highlighted={index === active || undefined}
            className="sg-item"
            onPointerMove={() => setCursor(index)}
            // Keep focus in the input so typing can continue.
            onMouseDown={(event) => event.preventDefault()}
            onClick={item.run}
          >
            {item.label}
            {item.hint && <span className="sg-option-count">{item.hint}</span>}
            {item.checked && <Icon name="check" />}
          </div>
        ))}
      </div>
      {!items.length && <p className="sg-hint">{hint}</p>}
    </>
  );
}

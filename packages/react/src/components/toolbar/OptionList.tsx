import { useState } from "react";
import type { FacetOption } from "../../hooks/useTableModel.js";
import { Badge, Checkbox, Input } from "../primitives/foundation.js";
import { useText } from "../../labels.js";

/** Searchable checkboxes for the values of one column. */
export function OptionList({
  label,
  options,
  selected,
  single,
  onChange,
}: {
  label: string;
  options: readonly FacetOption[];
  selected: readonly unknown[];
  single?: boolean;
  onChange: (values: unknown[]) => void;
}) {
  const t = useText();
  const column = label.toLowerCase();
  const [term, setTerm] = useState("");
  const chosen = new Set(selected.map(String));
  const shown = options.filter((option) =>
    option.label.toLowerCase().includes(term.trim().toLowerCase()),
  );

  function toggle(option: FacetOption, checked: boolean) {
    if (single) return onChange(checked ? [option.value] : []);
    onChange(
      checked
        ? [...selected, option.value]
        : selected.filter((value) => String(value) !== String(option.value)),
    );
  }

  return (
    <>
      <Input
        icon="search"
        aria-label={t("Search {column}", { column })}
        placeholder={t("Search {column}…", { column })}
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />
      <div className="sg-options" role="group" aria-label={label}>
        {shown.map((option) => (
          <label className="sg-option" key={String(option.value)}>
            <Checkbox
              aria-label={option.label}
              checked={chosen.has(String(option.value))}
              onCheckedChange={(checked) => toggle(option, checked)}
            />
            {option.variant || option.icon ? (
              <Badge variant={option.variant} icon={option.icon}>
                {option.label}
              </Badge>
            ) : (
              <span>{option.label}</span>
            )}
            {option.count !== undefined && (
              <span className="sg-option-count">
                {option.count.toLocaleString()}
              </span>
            )}
          </label>
        ))}
        {!shown.length && <p className="sg-hint">{t("No options")}</p>}
      </div>
    </>
  );
}

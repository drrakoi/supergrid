import { DebouncedInput } from "../primitives/DebouncedInput.js";
import { rangeValue } from "./filters.js";
import { useText } from "../../labels.js";

const text = (value: unknown) => (value == null ? "" : String(value));

/** Parse a bound the way the engine compares it. */
export const parseBound = (value: string, kind: "number" | "date") =>
  value === "" ? null : kind === "number" ? Number(value) : value;

export function RangeInputs({
  label,
  kind,
  value,
  onChange,
}: {
  label: string;
  kind: "number" | "date";
  value: unknown;
  onChange: (value: [unknown, unknown]) => void;
}) {
  const t = useText();
  const [from, to] = rangeValue(value);
  const names =
    kind === "date"
      ? (["{column} from", "{column} to"] as const)
      : (["{column} minimum", "{column} maximum"] as const);
  const type = kind === "date" ? "date" : "number";

  return (
    <div className="sg-range">
      <DebouncedInput
        type={type}
        step="any"
        aria-label={t(names[0], { column: label })}
        placeholder={t("Min")}
        max={kind === "date" ? text(to) || undefined : undefined}
        value={text(from)}
        onCommit={(next) => onChange([parseBound(next, kind), to])}
      />
      <span aria-hidden="true">–</span>
      <DebouncedInput
        type={type}
        step="any"
        aria-label={t(names[1], { column: label })}
        placeholder={t("Max")}
        min={kind === "date" ? text(from) || undefined : undefined}
        value={text(to)}
        onCommit={(next) => onChange([from, parseBound(next, kind)])}
      />
    </div>
  );
}

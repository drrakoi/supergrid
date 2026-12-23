import { isIncomplete } from "@supergrid/core";
import { Button, IconButton } from "../primitives/foundation.js";
import { describeRule, putRule } from "./filters.js";
import type { FilterControls } from "./shared.js";
import { useText } from "../../labels.js";

/** The second toolbar row. Lists every filter, whichever mode created it. */
export function ActiveFilters<T extends object>({
  grid,
  state,
  fields,
  formatters,
}: Omit<FilterControls<T>, "facet">) {
  const t = useText();
  const active = state.filters.flatMap((rule, index) => {
    const field = fields.find((item) => item.id === rule.key);
    return field && !isIncomplete(rule) ? [{ field, rule, index }] : [];
  });
  if (!active.length) return null;
  const any = state.join === "or";

  return (
    <div className="sg-active" role="group" aria-label={t("Active filters")}>
      {active.length > 1 && (
        <Button
          variant="ghost"
          data-tip={t("Switch between matching all filters and any filter")}
          onClick={() => grid.setFilters(state.filters, any ? "and" : "or")}
        >
          {t(any ? "Match any" : "Match all")}
        </Button>
      )}
      {active.map(({ field, rule, index }) => {
        const text = describeRule(field, rule, formatters, t);
        return (
          <span className="sg-chip" key={index}>
            {text}
            <IconButton
              icon="close"
              label={t("Remove filter: {filter}", { filter: text })}
              onClick={() =>
                grid.setFilters(putRule(state.filters, index, undefined))
              }
            />
          </span>
        );
      })}
      <Button variant="ghost" onClick={grid.resetFilters}>
        {t("Reset")}
      </Button>
    </div>
  );
}

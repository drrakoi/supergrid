import type { GridApi } from "@supergrid/core";
import type { SearchOptions } from "../../types.js";
import { DebouncedInput } from "../primitives/DebouncedInput.js";
import { IconButton } from "../primitives/foundation.js";
import { useText } from "../../labels.js";

export function Search<T extends object>({
  grid,
  value,
  config,
}: {
  grid: GridApi<T>;
  value: string;
  config: SearchOptions<T>;
}) {
  const t = useText();
  return (
    <DebouncedInput
      type="search"
      aria-label={t("Search")}
      icon="search"
      placeholder={config.placeholder ?? t("Search…")}
      delay={config.debounce}
      value={value}
      onCommit={grid.search}
      trailing={(draft, commit) =>
        draft && (
          <IconButton
            className="sg-clear"
            icon="close"
            label={t("Clear search")}
            onClick={(event) => {
              event.currentTarget.parentElement
                ?.querySelector("input")
                ?.focus();
              commit("");
            }}
          />
        )
      }
    />
  );
}

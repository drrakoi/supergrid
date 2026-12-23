import type { ExportFormat, GridApi, RowScope } from "@supergrid/core";
import type { ExportOptions } from "../../types.js";
import { Button } from "../primitives/foundation.js";
import { Dropdown } from "../primitives/overlays.js";
import { useText } from "../../labels.js";

export function ExportMenu<T extends object>({
  grid,
  config,
  filtered,
  selected,
  loadedOnly,
}: {
  grid: GridApi<T>;
  config: ExportOptions<T>;
  filtered: boolean;
  selected: number;
  /** The browser only has the current server page. */
  loadedOnly: boolean;
}) {
  const t = useText();
  const {
    formats = ["csv", "json"],
    scopes = ["all", "filtered", "selected"],
  } = config;
  const labels: Record<RowScope, string> = {
    all: t(loadedOnly ? "Loaded rows" : "All rows"),
    filtered: t("Filtered rows"),
    selected: t("Selected rows ({count})", {
      count: selected.toLocaleString(),
    }),
  };
  const available = scopes.filter(
    (scope) =>
      scope === "all" ||
      (scope === "filtered" ? filtered && !loadedOnly : selected > 0),
  );
  // Always leave something to export when only narrower scopes are allowed.
  const shown: readonly RowScope[] = available.length
    ? available
    : scopes.slice(0, 1);

  return (
    <Dropdown>
      <Dropdown.Trigger>
        <Button className="sg-export sg-tool" icon="export">
          <span className="sg-tool-label">{t("Export")}</span>
        </Button>
      </Dropdown.Trigger>
      <Dropdown.Content>
        {shown.map((scope) => (
          <Dropdown.Group key={scope} label={labels[scope]}>
            {formats.map((format: ExportFormat) => (
              <Dropdown.Item
                key={format}
                aria-label={t("Export {rows} as {format}", {
                  rows: labels[scope].toLowerCase(),
                  format: format.toUpperCase(),
                })}
                onClick={() => void grid.export(format, scope)}
              >
                {format.toUpperCase()}
              </Dropdown.Item>
            ))}
          </Dropdown.Group>
        ))}
      </Dropdown.Content>
    </Dropdown>
  );
}

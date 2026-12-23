import { useRef, useState } from "react";
import type { GridApi, Id, Query, State } from "@supergrid/core";
import type { BulkAction } from "../../types.js";
import { Actions } from "../primitives/Actions.js";
import { Button, IconButton } from "../primitives/foundation.js";
import { useText } from "../../labels.js";

interface Matching {
  count: number;
  complete: boolean;
}

/** Select every match on the server. The ids are requested once per filter. */
function useServerSelection<T extends object>(
  grid: GridApi<T>,
  selected: number,
  query: Query,
  total: number,
  loadIds: ((query: Query) => Promise<readonly Id[]>) | undefined,
) {
  const { filters, join, search } = query;
  const key = JSON.stringify([filters, join, search]);
  const [loaded, setLoaded] = useState<{ key: string; count: number }>();
  const [status, setStatus] = useState<"busy" | "failed">();
  const latest = useRef({ key, request: 0 });
  latest.current.key = key;

  async function select() {
    if (!loadIds) return;
    const request = ++latest.current.request;
    // A cleared selection or a new filter makes the answer out of date.
    const current = () =>
      latest.current.request === request && latest.current.key === key;
    setStatus("busy");
    try {
      const ids = await loadIds(query);
      if (current()) {
        grid.selectMany(ids);
        setLoaded({ key, count: ids.length });
      }
      if (latest.current.request === request) setStatus(undefined);
    } catch {
      if (latest.current.request === request)
        setStatus(current() ? "failed" : undefined);
    }
  }

  function cancel() {
    latest.current.request++;
    setStatus(undefined);
    setLoaded(undefined);
  }

  const filtered = filters.length > 0 || !!search.trim();
  const matching: Matching | undefined = loadIds && {
    count: total,
    complete:
      (loaded?.key === key && selected >= loaded.count) ||
      (!filtered && selected >= total),
  };
  return { matching, select, cancel, status };
}

export function SelectionBar<T extends object>({
  grid,
  state,
  actions,
  matching: known,
  query,
  total,
  loadIds,
  floating,
  label,
}: {
  grid: GridApi<T>;
  state: State<T>;
  actions?: readonly BulkAction<T>[];
  /** Selectable rows that match the filters, or undefined if unknown. */
  matching?: Matching;
  query: Query;
  total: number;
  loadIds?: (query: Query) => Promise<readonly Id[]>;
  floating: boolean;
  label?: string;
}) {
  const t = useText();
  const count = state.selected.length;
  const server = useServerSelection(grid, count, query, total, loadIds);
  if (!count) return null;
  const matching = known ?? server.matching;

  return (
    <div className={floating ? "sg-bulk sg-floating" : "sg-bulk"}>
      <div
        className="sg-bulk-bar"
        role="group"
        aria-label={
          label
            ? t("Selected rows in {table}", { table: label })
            : t("Selected rows")
        }
      >
        <span className="sg-bulk-count" role="status">
          {t("{count} selected", { count: count.toLocaleString() })}
        </span>
        <IconButton
          icon="close"
          label={t("Clear selection")}
          onClick={() => {
            server.cancel();
            grid.clearSelection();
          }}
        />
        {matching && !matching.complete && (
          <Button
            variant="ghost"
            busy={server.status === "busy"}
            onClick={() =>
              known ? grid.selectAll("filtered") : void server.select()
            }
          >
            {t("Select all {count}", {
              count: matching.count.toLocaleString(),
            })}
          </Button>
        )}
        {server.status === "failed" && (
          <span role="alert">{t("Unable to select all rows")}</span>
        )}
        <span className="sg-spacer" aria-hidden="true" />
        <Actions
          compact
          items={actions?.map((action) => ({
            ...action,
            onClick: (rows: T[]) =>
              action.onClick(rows, { ids: state.selected, grid }),
          }))}
          row={grid.getSelectedRows()}
        />
      </div>
    </div>
  );
}

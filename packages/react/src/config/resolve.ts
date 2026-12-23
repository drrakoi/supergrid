import type {
  FilterMode,
  SuperTableProps,
  TablePagination,
  TableSelection,
} from "../types.js";
import type { GridField } from "./fields.js";

/** Treat `true` as "use the defaults" and `false` as "off". */
export function options<O extends object>(
  value: boolean | O | undefined,
  fallback = false,
): O | undefined {
  const setting = value ?? fallback;
  if (setting === false) return undefined;
  return setting === true ? ({} as O) : setting;
}

export function resolveSelection<T extends object>(
  value: SuperTableProps<T>["selection"],
) {
  const config = options<TableSelection<T>>(value);
  if (!config || config.enabled === false) return undefined;
  return {
    single: config.mode === "single",
    floating: config.toolbar !== "inline",
    allowed: (row: T) => !config.disabled?.(row),
    loadIds: config.loadIds,
  };
}

export type Selection<T extends object> = ReturnType<
  typeof resolveSelection<T>
>;

export function resolvePagination(
  value: SuperTableProps<never>["pagination"],
): TablePagination | undefined {
  return options<TablePagination>(value, true);
}

export function resolveFilters<T extends object>(
  toolbar: SuperTableProps<T>["toolbar"],
  fields: readonly GridField<T>[],
) {
  const filterable = fields.filter((field) => field.filter);
  const declared = filterable.filter((field) => field.column.filter);
  const config = options(
    toolbar ? toolbar.filters : toolbar,
    declared.length > 0,
  );
  if (!config || !filterable.length) return undefined;

  const chosen = config.columns?.flatMap((id) => {
    const field = filterable.find((item) => item.id === id);
    return field ? [field] : [];
  });
  const mode: FilterMode = config.mode ?? config.modes?.[0] ?? "plain";
  return {
    mode,
    switcher: config.switcher ?? "segments",
    modes: [...new Set([mode, ...(config.modes ?? [])])],
    /** Columns with their own button in plain mode. */
    plain: chosen ?? (declared.length ? declared : filterable),
    /** Columns offered by the advanced and command modes. */
    all: chosen ?? filterable,
  };
}

import { useContext } from "react";
import { fromLegacy } from "../config/legacy.js";
import { GridContext } from "../context.js";
import type { Props } from "../types.js";
import { SuperTable } from "./table/SuperTable.js";

/**
 * The original component, kept for existing code. It translates its props and
 * renders `SuperTable`, which new tables should use directly.
 */
export function Grid<
  T extends object,
  C extends object = Record<string, unknown>,
>(input: Props<T, C>) {
  const { defaults, ...config } = useContext(GridContext);
  const props: Props<T, C> = {
    searchable: true,
    sortable: true,
    pagination: true,
    density: "comfortable",
    actionMode: "inline",
    ...config,
    ...defaults,
    ...input,
  };
  return (
    <SuperTable<T> {...fromLegacy(props, (nested) => <Grid {...nested} />)} />
  );
}

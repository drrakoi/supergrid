import { createContext, useState, type ReactNode } from "react";
import { createGrid, type GridApi, type Id, type State } from "@supergrid/core";
import type { Density, Settings, Theme } from "./types.js";

type Config = Settings & { defaults?: Settings & { searchable?: boolean } };

export const GridContext = createContext<Config>({});

export function GridProvider({
  config,
  children,
}: {
  config: Config;
  children: ReactNode;
}) {
  return <GridContext.Provider value={config}>{children}</GridContext.Provider>;
}

export function useGrid<T extends object>(
  size?: number,
  initialState?: Partial<State<T>>,
) {
  return useState(() => {
    const grid = createGrid<T>(size);
    if (initialState) grid.setState(initialState);
    return grid;
  })[0];
}

/** Settings a table hands down to the tables in its details. */
export const ParentContext = createContext<{
  theme?: Theme;
  density?: Density;
}>({});

/** State that a table keeps for the nested tables inside its rows. */
export interface NestedStore {
  /** Loaded child rows, by nested table name and parent row. */
  rows: Map<string, Map<object, readonly object[]>>;
  /** Child controllers, so a reopened row looks the way it was left. */
  grids: Map<string, Map<Id, GridApi<never>>>;
}

export const NestedContext = createContext<NestedStore>({
  rows: new Map(),
  grids: new Map(),
});

import { createContext, useState, type ReactNode } from "react";
import { createGrid } from "@supergrid/core";
import type { Settings } from "../types.js";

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

export function useGrid<T extends object>(size?: number) {
  return useState(() => createGrid<T>(size))[0];
}

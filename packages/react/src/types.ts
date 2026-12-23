import type { IconSource, IconMap } from "./icons/index.js";
import type { ReactNode, ComponentType } from "react";
import type { Source, Key, GridApi, State, Engine, Id } from "@supergrid/core";

export type ColumnType =
  | "text"
  | "number"
  | "boolean"
  | "currency"
  | "percentage"
  | "decimal"
  | "date"
  | "datetime"
  | "time"
  | "relative"
  | "user"
  | "avatar"
  | "avatar-group"
  | "email"
  | "phone"
  | "url"
  | "badge"
  | "tag"
  | "indicator"
  | "color"
  | "select"
  | "multiselect"
  | "checkbox"
  | "switch"
  | "image"
  | "file"
  | "attachment"
  | "progress"
  | "rating"
  | "sparkline"
  | "trend"
  | "json"
  | "code"
  | "formula"
  | "custom"
  | "button"
  | "actions"
  | "link";

type Cell<T extends object, V> = { value: V; row: T; grid: GridApi<T> };

interface Base<T extends object> {
  label?: string;
  type?: ColumnType;
  width?: number;
  minWidth?: number;
  pinned?: "left" | "right";
  align?: "left" | "center" | "right";
  avatar?: Key<T>;
  subtitle?: Key<T>;
  variants?: Record<string, string>;
  currency?: string;
  aggregate?: "sum" | "average" | "count";
  format?: string | ((value: unknown, row: T) => ReactNode);
  compare?: (a: unknown, b: unknown) => number;
  editable?: boolean;
  options?: readonly string[];
  exportValue?: (row: T) => unknown;
  onClick?: (row: T) => unknown;
}

export type Column<T extends object> = Base<T> &
  (
    | {
        [K in Key<T>]: { key: K; render?: (cell: Cell<T, T[K]>) => ReactNode };
      }[Key<T>]
    | {
        key?: never;
        id: string;
        value: (row: T) => unknown;
        render?: (cell: Cell<T, unknown>) => ReactNode;
      }
  );

export function defineColumns<T extends object>(columns: Column<T>[]) {
  return columns;
}

export interface Action<T> {
  label: string;
  icon?: IconSource;
  variant?: "danger" | "primary";
  disabled?: (row: T) => boolean;
  visible?: (row: T) => boolean;
  confirm?:
    boolean | { title: string; description?: string; confirmLabel?: string };
  onClick: (row: T) => unknown;
}

export function defineActions<T>(actions: Action<T>[]) {
  return actions;
}

export type ActionMode = "inline" | "dropdown" | "hover" | "context" | "hybrid";
export type Theme = "light" | "dark" | "system";
export type Density = "compact" | "comfortable" | "spacious";
export type Variant = "default" | "bordered" | "minimal" | "striped" | "dashed";

export interface Settings {
  theme?: Theme;
  density?: Density;
  variant?: Variant;
  locale?: string;
  currency?: string;
  sortable?: boolean;
  pagination?: boolean | "infinite" | { size?: number; sizes?: number[] };
  resizable?: boolean;
  reorderable?: boolean;
  virtualized?: boolean | { height?: number; rowHeight?: number };
  filterable?: boolean | { mode: "simple" | "advanced" };
  exportable?: boolean;
}

export interface Plugin {
  limit?: number;
  groupBy?: string;
  setup?: <T extends object>(
    api: GridApi<T>,
    element: HTMLElement,
  ) => void | (() => void);
}

type Slot =
  | "toolbar"
  | "header"
  | "pagination"
  | "loading"
  | "empty"
  | "error"
  | "filter"
  | "actions"
  | "footer";

export interface Props<
  T extends object,
  C extends object = Record<string, unknown>,
> extends Settings {
  icons?: IconMap;
  id?: string;
  className?: string;
  ariaLabel?: string;
  rowClassName?: (row: T) => string;
  data: readonly T[] | Source<T>;
  getRowId?: (row: T) => Id;
  columns?: readonly Column<T>[];
  grid?: GridApi<T>;
  state?: State<T>;
  onStateChange?: (state: State<T>) => void;
  searchable?:
    boolean | { placeholder?: string; fields?: Key<T>[]; debounce?: number };
  selectable?:
    boolean | { mode?: "single" | "multiple"; disabled?: (row: T) => boolean };
  editable?:
    boolean | { mode?: "cell"; onSave?: (row: T, previous: T) => unknown };
  loading?: boolean;
  actions?: Action<T>[];
  actionMode?: ActionMode;
  bulkActions?: Action<T[]>[];
  toolbar?: {
    title?: string;
    description?: string;
    search?: boolean;
    filters?: boolean;
    columns?: boolean;
    refresh?: boolean;
    export?: boolean;
    fullscreen?: boolean;
    density?: boolean;
    views?: boolean;
    sort?: boolean;
    actions?: Action<void>[];
  };
  slots?: Partial<
    Record<
      Slot,
      ComponentType<{
        grid: GridApi<T>;
        row?: T;
        error?: unknown;
        total: number;
      }>
    >
  >;
  childrenGrid?: Nested<T, C>;
  detailsLayout?: "tabs" | "stacked";
  details?:
    | ((row: T) => ReactNode)
    | {
        label: string;
        icon?: IconSource;
        count?: (row: T) => number;
        grid?: Nested<T, C>;
        render?: (row: T) => ReactNode;
      }[];
  plugins?: Plugin[];
  engine?: Engine;
  cache?: boolean;
}

export type Nested<T, C extends object> = Omit<Props<C>, "data"> & {
  data: (
    parent: T,
    context: { signal: AbortSignal },
  ) => readonly C[] | Promise<readonly C[]>;
};

import type { IconSource, IconMap } from "./icons/index.js";
import type { CSSProperties, ReactNode, ComponentType } from "react";
import type { Labels } from "./labels.js";
import type {
  Engine,
  Feed,
  ExportFormat,
  GridApi,
  Id,
  Key,
  Query,
  Room,
  RowScope,
  Source,
  State,
} from "@supergrid/core";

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
  | "duration"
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

export interface ColumnOption {
  label: string;
  value: string | number | boolean;
  /** Badge tone: success, warning, danger, info or your own CSS hook. */
  variant?: string;
  /** Replaces the dot in front of a badge. */
  icon?: IconSource;
}

export type FilterType =
  "text" | "range" | "date-range" | "multi-select" | "select" | "boolean";

export interface ColumnFilter {
  type: FilterType;
  /** Show matching row counts next to each option. */
  faceted?: boolean;
}

/** Shows a cell as an input box before it is edited. */
export interface CellInput {
  icon?: IconSource;
  placeholder?: string;
  /** success, warning, danger, info or your own CSS hook. */
  tone?: string;
}

/** What a cell opens below its row. */
export type CellDetails<T extends object> = TableDetailsEntry<
  T,
  // Each cell can open rows of a different kind.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any
>;

interface Base<T extends object> {
  label?: string;
  /** Explains the column when its heading is pointed at. */
  description?: string;
  /** Explains a cell. Text that is cut off gets a tooltip by itself. */
  tooltip?: (cell: { value: unknown; row: T }) => string | undefined;
  /** Always show an input box, so it is clear what to fill in. */
  input?: boolean | CellInput;
  /** Let each cell open details of its own, such as the entries of one day. */
  details?: CellDetails<T>;
  /** False keeps the column open while it is empty. See `emptyColumns`. */
  foldable?: boolean;
  type?: ColumnType;
  width?: number;
  minWidth?: number;
  pinned?: "left" | "right";
  align?: "left" | "center" | "right";
  /** Column with an image URL, or true to show initials. */
  avatar?: Key<T> | true;
  subtitle?: Key<T>;
  variants?: Record<string, string>;
  currency?: string;
  aggregate?: "sum" | "average" | "count" | ((rows: readonly T[]) => ReactNode);
  /** Heading shared by neighboring columns, in a row above their labels. */
  group?: string;
  /**
   * Draw attention to cells: muted, success, warning, danger, info or your own
   * CSS hook. A fixed tone also covers the header.
   */
  tone?: string | ((cell: { value: unknown; row: T }) => string | undefined);
  /** Show progress towards this number in each cell and group total. */
  target?: number;
  /** Class name for the cells of this column. */
  className?: string;
  format?: string | ((value: unknown, row: T) => ReactNode);
  compare?: (a: unknown, b: unknown) => number;
  /** Return a text instead of false to explain why a cell is locked. */
  editable?: boolean | ((row: T) => boolean | string);
  /** Return a message to reject an edit. */
  validate?: (value: unknown, row: T) => string | null | undefined | false;
  /** Known values. Used by badges, filters and the cell editor. */
  options?: readonly (string | ColumnOption)[];
  /** False excludes the column. If any column is true, only those are searched. */
  searchable?: boolean;
  sortable?: boolean;
  hideable?: boolean;
  pinnable?: boolean;
  /** Offer this column for grouping. Defaults to columns with known values. */
  groupable?: boolean;
  /** Inferred from the column type when omitted. False disables filtering. */
  filter?: ColumnFilter | false;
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
        /** Turn an edited value into a change to the row. Makes it editable. */
        update?: (value: unknown, row: T) => Partial<T>;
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
export type Density = "compact" | "default" | "comfortable" | "spacious";
/** "auto" follows the width of the table. */
export type DensityMode = Density | "auto";
export type Variant = "default" | "bordered" | "minimal" | "striped" | "dashed";

export interface Settings {
  theme?: Theme;
  density?: DensityMode;
  variant?: Variant;
  locale?: string;
  currency?: string;
  /** Translate or reword the texts of the table. */
  labels?: Labels;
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
  | "noResults"
  | "error"
  | "filter"
  | "actions"
  | "footer";

export type Slots<T extends object> = Partial<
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

export interface EditOptions<T> {
  /**
   * "cell" saves each edit. "draft" collects edits until the user saves or
   * discards them. Defaults to "cell".
   */
  mode?: "cell" | "draft";
  /** Persist an edit. A rejection keeps the previous value. */
  onSave?: (row: T, previous: T) => unknown;
  /**
   * Persist several rows together: drafts, pasted cells and filled cells.
   * Without it, `onSave` runs once per row.
   */
  onSaveAll?: (changes: readonly { id: Id; row: T; previous: T }[]) => unknown;
  /** Show the new value while saving and roll it back on failure. */
  optimistic?: boolean;
}

/** Props of the original `Grid` component. New tables should use `SuperTable`. */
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
  editable?: boolean | EditOptions<T>;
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
  slots?: Slots<T>;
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

export type FilterMode = "plain" | "advanced" | "command";

export interface SearchOptions<T extends object> {
  placeholder?: string;
  /** Column ids or data keys. Defaults to the searchable columns. */
  columns?: readonly Key<T>[];
  /** Milliseconds to wait after typing. Defaults to 250. */
  debounce?: number;
}

export interface FilterOptions {
  /** Initial mode. Every mode edits the same filters. */
  mode?: FilterMode;
  /** Modes offered to the user. Defaults to the initial mode only. */
  modes?: readonly FilterMode[];
  /** How to switch modes. Defaults to "segments", icons after the filters. */
  switcher?: "segments" | "menu";
  /** Column ids, in order. Defaults to columns that declare a filter. */
  columns?: readonly string[];
}

export interface SortOptions {
  multiple?: boolean;
  reorderable?: boolean;
}

export interface ViewOptions {
  columns?: boolean;
  density?: boolean;
  pinning?: boolean;
  grouping?: boolean;
  /** Pass a storage key to keep views in local storage between visits. */
  savedViews?: boolean | { storageKey: string };
}

export interface ExportRequest<T extends object> {
  format: ExportFormat;
  scope: RowScope;
  query: Query;
  selected: readonly Id[];
  grid: GridApi<T>;
}

export interface ExportOptions<T extends object> {
  formats?: readonly ExportFormat[];
  scopes?: readonly RowScope[];
  /** Replace the browser download, for example to export on the server. */
  onExport?: (request: ExportRequest<T>) => unknown;
}

export interface TableToolbar<T extends object> {
  /** Your own controls, next to the title or above the toolbar. */
  leading?: ReactNode;
  title?: string;
  description?: string;
  search?: boolean | SearchOptions<T>;
  filters?: boolean | FilterOptions;
  sort?: boolean | SortOptions;
  view?: boolean | ViewOptions;
  export?: boolean | ExportOptions<T>;
  refresh?: boolean;
  fullscreen?: boolean;
  actions?: Action<void>[];
}

export interface TableSelection<T extends object> {
  enabled?: boolean;
  mode?: "single" | "multiple";
  /** Where bulk actions appear. Defaults to "floating". */
  toolbar?: "floating" | "inline";
  disabled?: (row: T) => boolean;
  /**
   * Load the ids of every matching row, so "Select all" also works on a server
   * table. Bulk actions receive them as `ids`.
   */
  loadIds?: (query: Query) => Promise<readonly Id[]>;
}

export interface BulkAction<T extends object> extends Omit<
  Action<T[]>,
  "onClick"
> {
  onClick: (
    /** Selected rows that have been loaded. */
    rows: T[],
    context: { ids: readonly Id[]; grid: GridApi<T> },
  ) => unknown;
}

export interface TablePagination {
  pageSize?: number;
  pageSizes?: readonly number[];
  mode?: "pages" | "infinite";
  /**
   * Total rows on the server. `data` is then one page that is already filtered
   * and sorted. Read the query from `onStateChange`.
   */
  rowCount?: number;
}

export interface StateMessage {
  title?: string;
  description?: string;
  action?: { label: string; icon?: IconSource; onClick: () => unknown };
}

export interface TableStates {
  empty?: StateMessage;
  noResults?: StateMessage;
  error?: StateMessage;
}

export interface TableDetailsEntry<T extends object, C extends object> {
  label: string;
  icon?: IconSource;
  count?: (row: T) => number;
  /** A nested table with its own search, sorting and selection. */
  table?: NestedTable<T, C>;
  render?: (row: T, id: Id) => ReactNode;
}

type NestedData<T, C extends object> = {
  data: (
    parent: T,
    context: { signal: AbortSignal },
  ) => readonly C[] | Promise<readonly C[]>;
};

export type NestedTable<T, C extends object> = Omit<
  SuperTableProps<C>,
  "data" | "ariaLabel"
> &
  NestedData<T, C> & { ariaLabel?: string | ((parent: T) => string) };

export interface SuperTableProps<
  T extends object,
  C extends object = Record<string, unknown>,
> {
  /**
   * Rows, a function that loads one page from a server, or a feed of rows that
   * change many times per second.
   */
  data: readonly T[] | Source<T> | Feed<T>;
  columns?: readonly Column<T>[];
  /** Property or function that identifies a row. Defaults to `id`. */
  rowKey?: Key<T> | ((row: T) => Id);

  id?: string;
  className?: string;
  /** Also accepts tokens such as `--sg-accent`. */
  style?: CSSProperties & Record<`--${string}`, string | number>;
  ariaLabel?: string;
  /** Direction of the text. Follows the page unless it is set. */
  dir?: "ltr" | "rtl";
  /**
   * Scrollbars that float over the rows and look the same everywhere, or those
   * of the browser. Defaults to `overlay`.
   */
  scrollbars?: "overlay" | "native";
  rowClassName?: (row: T) => string;
  theme?: Theme;
  density?: DensityMode;
  variant?: Variant;
  locale?: string;
  currency?: string;
  /** Translate or reword the texts of the table. */
  labels?: Labels;
  icons?: IconMap;

  toolbar?: false | TableToolbar<T>;
  selection?: boolean | TableSelection<T>;
  pagination?: boolean | TablePagination;
  sortable?: boolean;
  resizable?: boolean;
  reorderable?: boolean;
  /** Sort, pin, group and hide from each header. Defaults to true. */
  columnMenu?: boolean;
  editable?: boolean | EditOptions<T>;
  /**
   * Select ranges of cells to copy, paste, fill, clear and add up, as in a
   * spreadsheet.
   */
  ranges?: boolean;
  /** Columns without any value shrink to a thin strip. Defaults to "show". */
  emptyColumns?: "fold" | "show";
  /** Tint cells for a moment when they change: all of them or some columns. */
  highlightChanges?: boolean | readonly string[];
  /** Share edits and cursors with others. See `useRoom`. */
  room?: Room;
  /** Render only the rows in view. Rows may have different heights. */
  virtualized?: Settings["virtualized"];

  actions?: Action<T>[];
  actionMode?: ActionMode;
  bulkActions?: readonly BulkAction<T>[];
  details?:
    ((row: T, id: Id) => ReactNode) | readonly TableDetailsEntry<T, C>[];
  detailsLayout?: "tabs" | "stacked";

  /** First load. Shows placeholder rows until there is data. */
  loading?: boolean;
  /** Background load. Keeps the current rows on screen. */
  fetching?: boolean;
  error?: unknown;
  onRetry?: () => unknown;
  /** Block interaction with the whole table. */
  disabled?: boolean;
  states?: TableStates;
  slots?: Slots<T>;

  grid?: GridApi<T>;
  /** Sorting, filters, grouping and more on first render. */
  initialState?: Partial<State<T>>;
  /** Control the state yourself. Requires `onStateChange`. */
  state?: State<T>;
  onStateChange?: (state: State<T>) => void;
  plugins?: Plugin[];
  engine?: Engine;
  /** Keep recent server pages in memory. Defaults to true. */
  cache?: boolean;
}

export type Id = string | number;
export type Key<T> = Extract<keyof T, string>;

export type Operator =
  | "equals"
  | "not"
  | "contains"
  | "notContains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  /** Inclusive `[from, to]`. Either bound may be null. */
  | "between"
  | "in"
  | "notIn"
  | "empty"
  | "notEmpty";

export type FilterRule = Readonly<{
  key: string;
  operator: Operator;
  value: unknown;
}>;
export type Join = "and" | "or";

export type SortRule = Readonly<{ key: string; direction: "asc" | "desc" }>;
export type Sort =
  | null
  | (SortRule & {
      readonly secondary?: readonly SortRule[];
    });

export interface Query {
  page: number;
  size: number;
  search: string;
  sort: Sort;
  filters: readonly FilterRule[];
  /** How filters combine. Search always applies on top. Defaults to "and". */
  join?: Join;
  /** Column to group by. Sort by it first when loading from a server. */
  groupBy?: string | null;
}

/** Matching row counts by column, then by option value. */
export type Facets = Readonly<Record<string, Readonly<Record<string, number>>>>;

export type Source<T> = (query: Query & { signal: AbortSignal }) => Promise<{
  rows: T[];
  total: number;
  facets?: Facets;
}>;

/** `false` unpins a column that is pinned by its definition. */
export type PinState = "left" | "right" | false;

export type State<T> = Readonly<
  Query & {
    selected: readonly Id[];
    expanded: readonly Id[];
    hidden: readonly string[];
    order: readonly string[];
    widths: Readonly<Record<string, number>>;
    pins: Readonly<Record<string, PinState>>;
    /** Keys of collapsed groups. */
    collapsed?: readonly string[];
    editing: null | readonly [Id, string];
    changes: readonly (readonly [Id, Partial<T>])[];
    /** The changes at the last save. What differs from them is a draft. */
    saved?: readonly (readonly [Id, Partial<T>])[];
    /** Empty columns that were opened by hand. */
    unfolded?: readonly string[];
    /** The open cell of each row that shows the details of one cell. */
    openCells?: readonly (readonly [Id, string])[];
    revision: number;
  }
>;

export interface Row<T> {
  id: Id;
  data: T;
}

export interface Field<T> {
  id: string;
  read: (row: T) => unknown;
  compare?: (a: unknown, b: unknown) => number;
  /** Compare filter values as numbers or calendar days instead of text. */
  kind?: "number" | "date";
  /** Reads the property named by `id` and nothing else. */
  plain?: boolean;
}

/** What a table shows, for an index to work out. */
export interface Arrangement {
  sort: Sort;
  filters: readonly FilterRule[];
  join?: Join;
  search: string;
}

/**
 * Keeps the values of a feed in a form that is quick to filter, sort and add
 * up. It answers undefined to what it cannot do, and the feed does that itself.
 */
export interface FeedIndex<T> {
  /** Start over with these rows. The array changes in place later. */
  load: (rows: readonly T[]) => void;
  /** One row has new values for the keys of this patch. */
  update: (at: number, patch: Partial<T>) => void;
  /** Positions of the matching rows, in order. */
  arrange: (
    query: Arrangement,
    fields: ReadonlyMap<string, Field<T>>,
    searchable: readonly Field<T>[],
  ) => Uint32Array | undefined;
  /** The sum of all rows, or of those in the last arrangement. */
  sum: (field: Field<T>, arranged: boolean) => number | undefined;
  /** Called once when it is ready, if that takes a moment. */
  onReady?: (listener: () => void) => void;
}

export type ExportFormat = "csv" | "json";
export type RowScope = "all" | "filtered" | "selected";
export type SelectionScope = "all" | "filtered" | "page";

export interface Binding<T> {
  /** Every loaded row. */
  rows: readonly Row<T>[];
  /** Loaded rows that match the current filters. Defaults to `rows`. */
  filtered?: readonly Row<T>[];
  /** Rows on the current page. Defaults to `filtered`. */
  visible?: readonly Row<T>[];
  allowed: (row: T) => boolean;
  single: boolean;
  export: (format: ExportFormat, scope: RowScope) => void;
  focus: (id: Id, key?: string) => void;
  controlled?: State<T>;
  onChange?: (s: State<T>) => void;
  limit?: number;
}

export interface Engine {
  sort(values: Float64Array, signal: AbortSignal): Promise<Uint32Array>;
}

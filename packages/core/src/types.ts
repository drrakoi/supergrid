export type Id = string | number;
export type Key<T> = Extract<keyof T, string>;
export type Operator = "equals" | "contains" | "gt" | "lt" | "not";
export type SortRule = Readonly<{ key: string; direction: "asc" | "desc" }>;

export interface Query {
  page: number;
  size: number;
  search: string;
  sort: null | (SortRule & { readonly secondary?: readonly SortRule[] });
  filters: readonly Readonly<{
    key: string;
    operator: Operator;
    value: unknown;
  }>[];
}

export type Source<T> = (
  query: Query & { signal: AbortSignal },
) => Promise<{ rows: T[]; total: number }>;

export type State<T> = Readonly<
  Query & {
    selected: readonly Id[];
    expanded: readonly Id[];
    hidden: readonly string[];
    order: readonly string[];
    widths: Readonly<Record<string, number>>;
    pins: Readonly<Record<string, "left" | "right">>;
    editing: null | readonly [Id, string];
    changes: readonly (readonly [Id, Partial<T>])[];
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
}

export interface Binding<T> {
  rows: readonly Row<T>[];
  allowed: (row: T) => boolean;
  single: boolean;
  export: (format: "csv" | "json") => void;
  focus: (id: Id, key?: string) => void;
  controlled?: State<T>;
  onChange?: (s: State<T>) => void;
  limit?: number;
}

export interface Engine {
  sort(values: Float64Array, signal: AbortSignal): Promise<Uint32Array>;
}

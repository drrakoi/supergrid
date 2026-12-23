import { binary } from "./binary.js";

/** What lib.rs exports. Pointers are offsets into the memory. */
export interface Exports {
  memory: WebAssembly.Memory;
  reset: (rows: number) => void;
  add_column: () => number;
  values: (column: number) => number;
  dirty: () => number;
  ranks: (column: number, length: number) => number;
  mask: (index: number, length: number) => number;
  add_range: (
    column: number,
    low: number,
    high: number,
    above: boolean,
    below: boolean,
  ) => void;
  add_mask: (column: number, mask: number, search: boolean) => void;
  add_key: (column: number, descending: boolean, ranked: boolean) => void;
  arrange: (any: boolean) => number;
  order: () => number;
  sum: (column: number, arranged: boolean) => number;
  sort: () => number;
}

let compiled: Promise<WebAssembly.Module> | undefined;

/** Compile once. Every table then gets an instance with its own memory. */
export function compile() {
  compiled ??= WebAssembly.compile(
    Uint8Array.from(atob(binary), (letter) => letter.charCodeAt(0)),
  );
  return compiled;
}

export const instantiate = async () =>
  (await WebAssembly.instantiate(await compile()))
    .exports as unknown as Exports;

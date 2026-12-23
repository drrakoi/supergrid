import {
  compareText,
  isIncomplete,
  matches,
  sortRules,
  type FeedIndex,
  type Field,
  type FilterRule,
} from "@supergrid/core";
import { instantiate, type Exports } from "./instance.js";

/** The distinct texts of a column. Rust only sees their positions. */
interface Texts {
  known: Map<string, number>;
  list: string[];
  /** How many of them had a rank when it was last worked out. */
  ranked: number;
}

interface Column {
  at: number;
  texts?: Texts;
}

/** A cached mask, valid until the column gets a text it has not seen. */
interface Mask {
  signature: string;
  size: number;
}

/**
 * Filters, sorts and adds up a feed in Rust. Only rows that changed are placed
 * again. Until it has loaded, or where WebAssembly is blocked, the feed works
 * without it.
 *
 * Handles properties that hold numbers or texts. Computed columns, own compare
 * functions and lists are left to JavaScript.
 */
export function rustIndex<T extends object>(): FeedIndex<T> {
  let rust: Exports | undefined;
  let rows: readonly T[] = [];
  let ready: (() => void) | undefined;
  /** Null for columns with values that Rust cannot hold. */
  let columns = new Map<string, Column | null>();
  let masks: Mask[] = [];
  // Memory moves when it grows, so views are made again when it did.
  let buffer: ArrayBuffer | undefined;
  let views: Float64Array[] = [];
  let dirty = new Uint8Array();

  function start() {
    rust!.reset(rows.length);
    columns = new Map();
    masks = [];
    buffer = undefined;
  }

  function refresh() {
    if (buffer === rust!.memory.buffer) return;
    buffer = rust!.memory.buffer;
    views = [];
    for (const column of columns.values())
      if (column)
        views[column.at] = new Float64Array(
          buffer,
          rust!.values(column.at),
          rows.length,
        );
    dirty = new Uint8Array(buffer, rust!.dirty(), rows.length);
  }

  /** The number that stands for a value, or undefined if there is none. */
  function encode(column: Column, value: unknown): number | undefined {
    if (value == null) return NaN;
    if (typeof value === "number") return column.texts ? undefined : value;
    if (typeof value !== "string" || !column.texts) return undefined;
    const { known, list } = column.texts;
    let code = known.get(value);
    if (code === undefined) {
      code = list.length;
      list.push(value);
      known.set(value, code);
    }
    return code;
  }

  /** Columns are filled on first use, so unused ones cost nothing. */
  function columnOf(field: Field<T>): Column | null {
    if (!field.plain) return null;
    const known = columns.get(field.id);
    if (known !== undefined) return known;
    const key = field.id as keyof T;
    const sample = rows.find((row) => row[key] != null)?.[key];
    const column: Column = {
      at: rust!.add_column(),
      texts:
        typeof sample === "string"
          ? { known: new Map(), list: [], ranked: 0 }
          : undefined,
    };
    columns.set(field.id, column);
    buffer = undefined;
    refresh();
    const view = views[column.at];
    for (let i = 0; i < rows.length; i++) {
      const value = encode(column, rows[i][key]);
      if (value === undefined) {
        columns.set(field.id, null);
        return null;
      }
      view[i] = value;
    }
    return column;
  }

  function rank({ at, texts }: Column) {
    if (!texts || texts.ranked === texts.list.length) return;
    const { list } = texts;
    const sorted = [...list.keys()].sort((a, b) =>
      compareText(list[a], list[b]),
    );
    const pointer = rust!.ranks(at, list.length);
    const ranks = new Float64Array(rust!.memory.buffer, pointer, list.length);
    let place = 0;
    sorted.forEach((code, i) => {
      // Texts that count as equal, such as "a" and "A", share a rank.
      if (i && compareText(list[sorted[i - 1]], list[code])) place++;
      ranks[code] = place;
    });
    texts.ranked = list.length;
  }

  /** Test each distinct text once, however many rows have it. */
  function addMask(
    index: number,
    { at, texts }: Column,
    signature: string,
    search: boolean,
    test: (value: string | null) => boolean,
  ) {
    const { list } = texts!;
    const cached = masks[index];
    if (cached?.signature !== signature || cached.size !== list.length) {
      const pointer = rust!.mask(index, list.length + 1);
      const flags = new Uint8Array(
        rust!.memory.buffer,
        pointer,
        list.length + 1,
      );
      list.forEach((text, code) => {
        flags[code] = Number(test(text));
      });
      flags[list.length] = Number(test(null));
      masks[index] = { signature, size: list.length };
    }
    rust!.add_mask(at, index, search);
  }

  /** The limits a rule sets on a number, if it is that kind of rule. */
  function limits({ operator, value }: FilterRule) {
    const number = (part: unknown, missing: number) =>
      part == null || part === "" ? missing : Number(part);
    switch (operator) {
      case "gt":
        return { low: Number(value), above: true };
      case "gte":
        return { low: Number(value) };
      case "lt":
        return { high: Number(value), below: true };
      case "lte":
        return { high: Number(value) };
      case "between": {
        const [low, high] = value as readonly unknown[];
        return { low: number(low, -Infinity), high: number(high, Infinity) };
      }
      default:
        return undefined;
    }
  }

  function arrange(
    ...[query, fields, searchable]: Parameters<FeedIndex<T>["arrange"]>
  ) {
    if (!rust) return undefined;
    // Decide first, because a query cannot be taken back halfway.
    const rules = query.filters
      .filter((rule) => !isIncomplete(rule))
      .map((rule) => {
        const field = fields.get(rule.key);
        const column = field && columnOf(field);
        const range = column && !column.texts ? limits(rule) : undefined;
        return column && (column.texts || range)
          ? { rule, column, range, kind: field.kind }
          : undefined;
      });
    const keys = sortRules(query.sort).flatMap((rule) => {
      const field = fields.get(rule.key);
      if (!field) return [];
      const column = field.compare ? null : columnOf(field);
      return [column && { column, descending: rule.direction === "desc" }];
    });
    const term = query.search.trim().toLowerCase();
    const searched = term ? searchable.map(columnOf) : [];
    if (
      rules.includes(undefined) ||
      keys.includes(null) ||
      (term && !searched.length) ||
      // Numbers are searched as text, which Rust does not keep.
      searched.some((column) => !column?.texts)
    )
      return undefined;

    let index = 0;
    keys.forEach((key) => rank(key!.column));
    for (const item of rules) {
      const { rule, column, range, kind } = item!;
      if (range)
        rust.add_range(
          column.at,
          range.low ?? -Infinity,
          range.high ?? Infinity,
          !!range.above,
          !!range.below,
        );
      else
        addMask(index++, column, JSON.stringify(rule), false, (text) =>
          matches(text, rule.operator, rule.value, kind),
        );
    }
    for (const column of searched)
      addMask(index++, column!, "search:" + column!.at + term, true, (text) =>
        (text ?? "").toLowerCase().includes(term),
      );
    for (const key of keys)
      rust.add_key(key!.column.at, key!.descending, !!key!.column.texts);

    const count = rust.arrange(query.join === "or");
    return new Uint32Array(rust.memory.buffer, rust.order(), count);
  }

  instantiate().then(
    (loaded) => {
      rust = loaded;
      start();
      ready?.();
    },
    () => {
      // Blocked by a content security policy, for example. The feed goes on.
    },
  );

  return {
    load(next) {
      rows = next;
      if (rust) start();
    },
    update(at, patch) {
      if (!rust || !columns.size) return;
      refresh();
      for (const key of Object.keys(patch)) {
        const column = columns.get(key);
        if (!column) continue;
        const value = encode(column, patch[key as keyof T]);
        if (value === undefined) columns.set(key, null);
        else views[column.at][at] = value;
      }
      dirty[at] = 1;
    },
    arrange,
    sum(field, arranged) {
      const column = rust && columnOf(field);
      return column && !column.texts
        ? rust!.sum(column.at, arranged)
        : undefined;
    },
    onReady(listener) {
      if (rust) listener();
      else ready = listener;
    },
  };
}

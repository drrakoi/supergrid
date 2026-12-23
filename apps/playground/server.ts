import {
  groupedSort,
  processRows,
  type Id,
  type Query,
  type Source,
} from "@supergrid/core";
import type { Column } from "@supergrid/react";

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

/** Stands in for an API that filters, sorts and splits the rows. */
export function createServer<T extends { id: Id }>(
  data: readonly T[],
  columns: readonly Column<T>[],
) {
  const rows = data.map((row) => ({ id: row.id, data: row }));
  const fields = [...columns.map((column) => column.key!), "email"].map(
    (id) => ({ id, read: (row: T) => row[id as keyof T] }),
  );

  const match = (query: Query) =>
    processRows(
      rows,
      fields,
      {
        ...query,
        sort: query.groupBy
          ? groupedSort(query.sort, query.groupBy)
          : query.sort,
      },
      ["name", "email"],
    );

  const source: Source<T> = async ({ signal, ...query }) => {
    await wait(350, signal);
    const matches = match(query);
    const start = (query.page - 1) * query.size;
    return {
      rows: matches.slice(start, start + query.size).map((row) => row.data),
      total: matches.length,
    };
  };

  async function loadIds(query: Query) {
    await wait(350);
    return match(query).map((row) => row.id);
  }

  return { source, loadIds };
}
